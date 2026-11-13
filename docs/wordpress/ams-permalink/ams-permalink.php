<?php
/**
 * Plugin Name: AMS Permalink
 * Description: Builds an article's address from its category and keeps old links alive: when the address moves, the old one is saved, forwards to the article, and its cached page is cleared. Replaces AMS Khmer To Slug. Articles published before this plugin was switched on are never touched.
 * Version:     1.0.0
 * Author:      Soth Kimleng
 * Requires PHP: 7.4
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * WHAT THIS REPLACES, AND WHY (traced 2026-09-28, decided 2026-09-29)
 *
 * 1. Every article has ONE saved address: the Custom Permalinks field on the
 *    article (post meta `custom_permalink`). Custom Permalinks stores and
 *    serves it, but never fills it in. AMS Khmer To Slug did the filling.
 *
 * 2. Khmer To Slug rewrote that field on EVERY save and threw the old value
 *    away. Change the category of a published article and its old link became
 *    "page not found" (measured on post 226829: /entertainment/news/… = 404).
 *
 * 3. This plugin builds the SAME address (so new articles look like the ones
 *    readers already know) and adds what was missing:
 *      - the old address is saved on the article before a new one is written;
 *      - a request for an old address is forwarded to the article, wherever it
 *        lives now (always straight to the current address, never A -> B -> C);
 *      - the old page is removed from AMS Cache, or the forward would not be
 *        seen until the 24 h copy expired.
 *
 * 4. FUTURE ARTICLES ONLY. An article that was published before this plugin
 *    was switched on is never read or written here: its address stays frozen
 *    exactly as it is, so its links cannot break. Drafts that existed at
 *    switch-on count as future, they were never public.
 *
 * Like Khmer To Slug, this reads Custom Permalinks' option and writes its meta
 * directly. It calls no Custom Permalinks code.
 */

const AMS_PL_VERSION  = '1.0.0';
const AMS_PL_START    = 'ams_permalink_start';  // option: the moment this plugin was first switched on
const AMS_PL_BOX      = 'custom_permalink';     // Custom Permalinks' per-post key: the address in force
const AMS_PL_TABLE    = 'custom_permalink_table'; // Custom Permalinks' option: typed category addresses
const AMS_PL_OWN      = '_ams_permalink';       // the address this plugin last wrote
const AMS_PL_OLD      = '_ams_permalink_old';   // one row per earlier address
const AMS_PL_STATUSES = [ 'draft', 'pending', 'future', 'publish', 'private' ];

/**
 * Both of our meta values end in "|<post id>". Duplicate Page (and any other
 * copy tool) copies EVERY meta row to the new article; a copied row carries
 * the original's id, so it identifies itself as a copy and is ignored.
 */

/* ---------------------------------------------------------------- state --- */

function &ams_pl_state() {
	static $state = [
		'busy'   => false, // true while this plugin writes, so its own writes do not re-enter
		'before' => [],    // post id => what the article was before the save in progress
	];
	return $state;
}

/**
 * The switch-on moment. Written once and kept for good: replacing the plugin
 * with a newer zip, or switching it off and on, must not turn yesterday's
 * future article into an "older" one.
 */
function ams_pl_start() {
	$start = get_option( AMS_PL_START );
	if ( is_array( $start ) && isset( $start['time'], $start['post_id'] ) ) {
		return $start;
	}

	global $wpdb;
	$start = [
		'time'    => time(),
		'post_id' => (int) $wpdb->get_var( "SELECT MAX(ID) FROM {$wpdb->posts}" ),
	];
	update_option( AMS_PL_START, $start, true );
	return $start;
}
register_activation_hook( __FILE__, 'ams_pl_start' );

/* ------------------------------------------------------------ addresses --- */

/** "<path>|<post id>" -> path, or null when the row belongs to another article. */
function ams_pl_split( $value, $post_id ) {
	$value = (string) $value;
	$cut   = strrpos( $value, '|' );
	if ( false === $cut || (int) substr( $value, $cut + 1 ) !== (int) $post_id ) {
		return null;
	}
	return substr( $value, 0, $cut );
}

/**
 * One spelling per address, for comparing and for looking up. A browser asks
 * for a Khmer slug as %E1%9E…, WordPress stores it as %e1%9e…, a person may
 * paste the letters themselves: all three must find the same row.
 */
function ams_pl_key( $path ) {
	$path = rawurldecode( (string) $path );
	$path = trim( (string) preg_replace( '#/+#', '/', $path ), "/ \t\r\n" );
	if ( '' === $path || 1 !== preg_match( '//u', $path ) ) {
		return '';
	}
	return strtolower( $path );
}

/** The address this plugin last wrote for the article, null when it never has. */
function ams_pl_own( $post_id ) {
	return ams_pl_split( get_post_meta( $post_id, AMS_PL_OWN, true ), $post_id );
}

/** The earlier addresses of the article, as keys. */
function ams_pl_old_list( $post_id ) {
	$list = [];
	foreach ( (array) get_post_meta( $post_id, AMS_PL_OLD, false ) as $value ) {
		$key = ams_pl_split( $value, $post_id );
		if ( null !== $key && '' !== $key ) {
			$list[] = $key;
		}
	}
	return array_values( array_unique( $list ) );
}

/**
 * Is this article ours to manage? Yes when we already manage it, when it was
 * created after switch-on, or when it existed then but was not published yet
 * (no date at all = a plain draft; a date after switch-on = scheduled).
 */
function ams_pl_is_managed( $post ) {
	if ( null !== ams_pl_own( $post->ID ) ) {
		return true;
	}

	$start = ams_pl_start();
	if ( $post->ID > (int) $start['post_id'] ) {
		return true;
	}
	if ( ! ams_pl_has_date( $post ) ) {
		return true;
	}
	return strtotime( $post->post_date_gmt . ' UTC' ) >= (int) $start['time'];
}

/** WordPress leaves the GMT date empty until a draft is published or dated. */
function ams_pl_has_date( $post ) {
	$gmt = (string) $post->post_date_gmt;
	return '' !== $gmt && '0000-00-00 00:00:00' !== $gmt;
}

/**
 * The front part of the address for one category: its typed address in Custom
 * Permalinks minus "category/", else its slug. Same rule as Khmer To Slug.
 */
function ams_pl_category_front( $term ) {
	foreach ( (array) get_option( AMS_PL_TABLE, [] ) as $address => $info ) {
		if ( ! isset( $info['id'] ) || (int) $info['id'] !== (int) $term->term_id ) {
			continue;
		}
		if ( isset( $info['kind'] ) && 'category' !== $info['kind'] ) {
			continue;
		}
		$front = trim( (string) preg_replace( '#^category/#', '', trim( (string) $address, '/' ) ), '/' );
		if ( '' !== $front ) {
			return $front;
		}
	}
	return $term->slug;
}

/**
 * The address the article should have. Same shape as Khmer To Slug: the
 * deepest ticked category wins, a tie goes to the first in name order,
 * `top-news` never counts, then the article slug.
 */
function ams_pl_build( $post ) {
	$skip    = (array) apply_filters( 'ams_permalink_skip_categories', [ 'top-news' ] );
	$deepest = null;
	$depth   = -1;

	foreach ( (array) get_the_category( $post->ID ) as $cat ) {
		if ( in_array( $cat->slug, $skip, true ) ) {
			continue;
		}
		$ancestors = count( get_ancestors( $cat->term_id, 'category' ) );
		if ( $ancestors > $depth ) {
			$deepest = $cat;
			$depth   = $ancestors;
		}
	}

	if ( null === $deepest ) {
		return $post->post_name . '/';
	}
	return ams_pl_category_front( $deepest ) . '/' . $post->post_name . '/';
}

/* ----------------------------------------------------------------- sync --- */

/**
 * Bring one article's address up to date. Every entry point ends here, and
 * running it twice in a row changes nothing the second time.
 */
function ams_pl_sync( $post_id ) {
	$state = &ams_pl_state();
	if ( $state['busy'] ) {
		return;
	}

	$post = get_post( $post_id );
	if ( ! $post instanceof WP_Post || 'post' !== $post->post_type ) {
		return;
	}
	if ( ! in_array( $post->post_status, AMS_PL_STATUSES, true ) ) {
		return; // auto-draft placeholders, trash, revisions
	}
	if ( false !== strpos( (string) $post->post_name, '__trashed' ) ) {
		return;
	}
	if ( ! ams_pl_is_managed( $post ) ) {
		return; // an older article: frozen
	}

	$own = ams_pl_own( $post_id );
	$box = (string) get_post_meta( $post_id, AMS_PL_BOX, true );

	/* No slug, no address. WordPress gives a draft its slug late (a Duplicate
	 * Page copy has none until it is saved), and whatever sits in the field
	 * until then was copied from another article. Khmer To Slug left it there. */
	if ( '' === (string) $post->post_name ) {
		if ( '' !== $box ) {
			$state['busy'] = true;
			try {
				delete_post_meta( $post_id, AMS_PL_BOX );
				delete_post_meta( $post_id, AMS_PL_OWN );
				ams_pl_clear_lookup( $box );
			} finally {
				$state['busy'] = false;
			}
		}
		return;
	}

	/* The address before this save. For an article we already manage: what we
	 * wrote last. For one we take over now: what the field holds, but only if
	 * the article was on the site before switch-on. On a NEW article a value
	 * we did not write is a copy of somebody else's address. */
	$start    = ams_pl_start();
	$existed  = $post->ID <= (int) $start['post_id'];
	$previous = null !== $own ? $own : ( $existed ? $box : '' );
	$new      = ams_pl_build( $post );
	$moved    = '' !== ams_pl_key( $previous ) && ams_pl_key( $previous ) !== ams_pl_key( $new );

	/* An address is worth keeping when people could have opened it: the
	 * article was public before this save. The second test covers an article
	 * we take over with a date already on it (an old one that was re-dated):
	 * we cannot know it was never public, and a spare row costs nothing. */
	$before = ams_pl_before( $post );
	$keep   = $moved && ( 'publish' === $before['status'] || ( null === $own && $before['dated'] ) );

	$state['busy'] = true;
	try {
		// Rows copied from another article by a duplicate tool.
		foreach ( (array) get_post_meta( $post_id, AMS_PL_OLD, false ) as $value ) {
			if ( null === ams_pl_split( $value, $post_id ) ) {
				delete_post_meta( $post_id, AMS_PL_OLD, wp_slash( $value ) );
			}
		}

		if ( $keep ) {
			ams_pl_remember( $post_id, $previous );
		}
		// An address that is current again is no longer an old one.
		ams_pl_forget( $post_id, $new );

		if ( $box !== $new ) {
			update_post_meta( $post_id, AMS_PL_BOX, wp_slash( $new ) );
			ams_pl_clear_lookup( $box );
			ams_pl_clear_lookup( $new );
			ams_pl_refresh_yoast( $post_id );
		}
		if ( $own !== $new ) {
			update_post_meta( $post_id, AMS_PL_OWN, wp_slash( $new . '|' . (int) $post_id ) );
		}

		if ( $moved ) {
			ams_pl_clear_lookup( $previous );
			ams_pl_purge( $previous );
		}
	} finally {
		$state['busy'] = false;
	}
}

function ams_pl_remember( $post_id, $path ) {
	$key = ams_pl_key( $path );
	if ( '' === $key ) {
		return;
	}
	$value = $key . '|' . (int) $post_id;
	if ( ! in_array( $value, (array) get_post_meta( $post_id, AMS_PL_OLD, false ), true ) ) {
		add_post_meta( $post_id, AMS_PL_OLD, wp_slash( $value ) );
	}
}

function ams_pl_forget( $post_id, $path ) {
	$key = ams_pl_key( $path );
	if ( '' !== $key ) {
		delete_post_meta( $post_id, AMS_PL_OLD, wp_slash( $key . '|' . (int) $post_id ) );
	}
}

/* ---------------------------------------------------------- entry points --- */

/**
 * What the article was BEFORE the save. A REST save stores the new status
 * first and the categories second, so by the time the category hook runs,
 * "publish" may describe a draft that is being published in this very request.
 */
function ams_pl_note_before( $post_id ) {
	$state = &ams_pl_state();
	$post  = get_post( $post_id );
	if ( $post instanceof WP_Post && ! isset( $state['before'][ $post->ID ] ) ) {
		$state['before'][ $post->ID ] = [
			'status' => $post->post_status,
			'dated'  => ams_pl_has_date( $post ),
		];
	}
}
add_action( 'pre_post_update', 'ams_pl_note_before', 1 );

/** Without a save in progress (a bare category change) the article is what it is. */
function ams_pl_before( $post ) {
	$state = &ams_pl_state();
	if ( isset( $state['before'][ $post->ID ] ) ) {
		return $state['before'][ $post->ID ];
	}
	return [
		'status' => $post->post_status,
		'dated'  => ams_pl_has_date( $post ),
	];
}

/**
 * Every save, from wp-admin, the dashboard or a bulk tool. REST holds this
 * hook back until the categories are stored, so they are correct here.
 * Priority 20: after Khmer To Slug (10) for as long as both are switched on.
 */
function ams_pl_after_save( $post_id ) {
	ams_pl_sync( (int) $post_id );

	$state = &ams_pl_state();
	unset( $state['before'][ (int) $post_id ] );
}
add_action( 'wp_after_insert_post', 'ams_pl_after_save', 20, 1 );

/** A category change that does not come with a save (Category Merge, quick tools). */
function ams_pl_after_terms( $object_id, $terms, $tt_ids, $taxonomy ) {
	if ( 'category' === $taxonomy ) {
		ams_pl_sync( (int) $object_id );
	}
}
add_action( 'set_object_terms', 'ams_pl_after_terms', 20, 4 );

/**
 * Somebody else wrote the address field: Duplicate Page copying the original's
 * address onto the copy, or a hand-typed value. For an article we manage the
 * field is ours, so it is put right at once. Older articles are left alone.
 */
function ams_pl_box_written( $meta_id, $post_id, $meta_key, $meta_value ) {
	if ( AMS_PL_BOX === $meta_key ) {
		ams_pl_sync( (int) $post_id );
		return;
	}

	// Our own rows, copied onto another article: they name the original.
	$state = &ams_pl_state();
	if ( ( AMS_PL_OLD === $meta_key || AMS_PL_OWN === $meta_key ) && ! $state['busy'] && null === ams_pl_split( $meta_value, $post_id ) ) {
		delete_post_meta( $post_id, $meta_key, wp_slash( $meta_value ) );
	}
}
add_action( 'added_post_meta', 'ams_pl_box_written', 99, 4 );
add_action( 'updated_post_meta', 'ams_pl_box_written', 99, 4 );

/* -------------------------------------------------------------- forward --- */

/** The published article that last held this address, 0 when there is none. */
function ams_pl_find( $path ) {
	global $wpdb;

	$key = ams_pl_key( $path );
	if ( '' === $key ) {
		return 0;
	}

	$rows = $wpdb->get_results(
		$wpdb->prepare(
			"SELECT post_id, meta_value FROM {$wpdb->postmeta} WHERE meta_key = %s AND meta_value LIKE %s ORDER BY meta_id DESC LIMIT 20",
			AMS_PL_OLD,
			$wpdb->esc_like( $key . '|' ) . '%'
		)
	);

	foreach ( (array) $rows as $row ) {
		// Exact match only, and never a row copied from another article.
		if ( ams_pl_split( $row->meta_value, (int) $row->post_id ) !== $key ) {
			continue;
		}
		$post = get_post( (int) $row->post_id );
		if ( $post instanceof WP_Post && 'post' === $post->post_type && 'publish' === $post->post_status ) {
			return (int) $post->ID;
		}
	}
	return 0;
}

/** A path on this site, without the folder WordPress itself lives in. */
function ams_pl_site_path( $path ) {
	$path = trim( (string) $path, '/' );
	$home = trim( (string) wp_parse_url( home_url(), PHP_URL_PATH ), '/' );
	if ( '' === $home ) {
		return $path;
	}
	if ( 0 !== stripos( $path . '/', $home . '/' ) ) {
		return '';
	}
	return trim( substr( $path, strlen( $home ) ), '/' );
}

/**
 * An old address forwards to the article. Only when WordPress found nothing
 * at the address: a page that exists always wins. Priority 1, before
 * WordPress starts guessing a similar-looking article (priority 10).
 */
function ams_pl_forward() {
	if ( ! is_404() ) {
		return;
	}
	$method = isset( $_SERVER['REQUEST_METHOD'] ) ? strtoupper( (string) $_SERVER['REQUEST_METHOD'] ) : 'GET';
	if ( 'GET' !== $method && 'HEAD' !== $method ) {
		return;
	}

	$request = isset( $_SERVER['REQUEST_URI'] ) ? (string) wp_unslash( $_SERVER['REQUEST_URI'] ) : '';
	$parts   = explode( '?', $request, 2 );
	$asked   = ams_pl_site_path( $parts[0] );

	$post_id = ams_pl_find( $asked );
	if ( ! $post_id ) {
		return;
	}

	$target = get_permalink( $post_id );
	if ( ! $target ) {
		return;
	}
	$lands = ams_pl_site_path( (string) wp_parse_url( $target, PHP_URL_PATH ) );
	if ( ams_pl_key( $lands ) === ams_pl_key( $asked ) ) {
		return; // never forward a page to itself
	}
	if ( isset( $parts[1] ) && '' !== $parts[1] ) {
		$target .= ( false === strpos( $target, '?' ) ? '?' : '&' ) . $parts[1];
	}

	/* No browser may keep this answer. An article moved back to its first
	 * address would otherwise loop for everyone who remembered "A goes to B". */
	nocache_headers();
	if ( wp_safe_redirect( $target, 301, 'AMS Permalink' ) ) {
		exit;
	}
}
add_action( 'template_redirect', 'ams_pl_forward', 1 );

/* --------------------------------------------------------------- copies --- */

/** Percent-escapes as WordPress writes them and as browsers send them. */
function ams_pl_spellings( $path ) {
	$path  = trim( (string) $path, '/' );
	$upper = (string) preg_replace_callback(
		'/%[0-9a-fA-F]{2}/',
		function ( $m ) {
			return strtoupper( $m[0] );
		},
		$path
	);
	return array_values( array_unique( [ $path, strtolower( $path ), $upper ] ) );
}

/** Remove the page stored under an address from AMS Cache. */
function ams_pl_purge( $path ) {
	if ( '' === trim( (string) $path, '/' ) ) {
		return;
	}
	foreach ( ams_pl_spellings( $path ) as $spelling ) {
		if ( function_exists( 'scm_purge_cache_uri' ) ) {
			try {
				scm_purge_cache_uri( '/' . $spelling . '/' );
			} catch ( Throwable $e ) {
				// A cache that cannot be reached must not fail the save.
			}
		}
		do_action( 'ams_permalink_purge', '/' . $spelling . '/' );
	}
}

/**
 * Custom Permalinks remembers "this address = that article" for 24 hours in
 * the object cache. Without this the old address keeps opening the article.
 * Key format is Custom Permalinks' own (query_post()).
 */
function ams_pl_clear_lookup( $path ) {
	if ( '' === trim( (string) $path, '/' ) ) {
		return;
	}
	foreach ( ams_pl_spellings( $path ) as $spelling ) {
		foreach ( [ $spelling, $spelling . '/' ] as $asked ) {
			wp_cache_delete( 'cp$_' . str_replace( '/', '-', $asked ) . '_#cp', 'custom_permalinks' );
		}
	}
}

/**
 * Yoast builds its record of the article earlier in the save than the address
 * is written, so canonical, og:url and the sitemap would carry the previous
 * address. Rebuild it once the address is final (as Khmer To Slug did).
 */
function ams_pl_refresh_yoast( $post_id ) {
	if ( ! function_exists( 'YoastSEO' ) || ! class_exists( '\Yoast\WP\SEO\Integrations\Watchers\Indexable_Post_Watcher' ) ) {
		return;
	}
	try {
		$yoast = YoastSEO();
		if ( ! is_object( $yoast ) || ! isset( $yoast->classes ) || ! is_object( $yoast->classes ) || ! method_exists( $yoast->classes, 'get' ) ) {
			return;
		}
		$watcher = $yoast->classes->get( \Yoast\WP\SEO\Integrations\Watchers\Indexable_Post_Watcher::class );
		if ( is_object( $watcher ) && method_exists( $watcher, 'build_indexable' ) ) {
			$watcher->build_indexable( $post_id );
		}
	} catch ( Throwable $e ) {
		// Yoast missing or changed: the address is saved all the same.
	}
}

/* ---------------------------------------------------------------- admin --- */

/** Read-only: what this plugin holds for the article. Nothing to fill in. */
function ams_pl_render_box( $post ) {
	if ( ! in_array( $post->post_status, AMS_PL_STATUSES, true ) || '' === (string) $post->post_name ) {
		echo '<p>The address is set when the article is saved.</p>';
		return;
	}
	if ( ! ams_pl_is_managed( $post ) ) {
		echo '<p><strong>Older article.</strong> Its address is frozen and is not changed by this plugin.</p>';
		return;
	}

	$own = ams_pl_own( $post->ID );
	echo '<p><strong>Address</strong><br><code>/' . esc_html( rawurldecode( trim( (string) $own, '/' ) ) ) . '/</code></p>';

	$old = ams_pl_old_list( $post->ID );
	echo '<p><strong>Old addresses that forward here</strong></p>';
	if ( ! $old ) {
		echo '<p>None.</p>';
		return;
	}
	echo '<ul style="margin:0 0 0 1.2em;list-style:disc">';
	foreach ( $old as $key ) {
		echo '<li><code>/' . esc_html( $key ) . '/</code></li>';
	}
	echo '</ul>';
}

add_action( 'add_meta_boxes_post', function () {
	add_meta_box( 'ams-permalink', 'AMS Permalink', 'ams_pl_render_box', 'post', 'side', 'low' );
} );

/** On the Plugins screen: since when, so "future article" has a date. */
add_filter( 'plugin_row_meta', function ( $links, $file ) {
	if ( plugin_basename( __FILE__ ) === $file ) {
		$start   = ams_pl_start();
		$links[] = esc_html( 'Manages articles first published after ' . wp_date( 'j M Y, H:i', (int) $start['time'] ) );
	}
	return $links;
}, 10, 2 );
