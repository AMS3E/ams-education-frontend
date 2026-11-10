<?php
/**
 * Plugin Name: AMS Link Fix
 * Description: EDUCATION edition, one job: retargets the hand-written category links in page content after the seven category addresses moved to news/<name>/ (2026-10-27). Dry-run first, one press to apply, every touched page's original content is kept and can be restored with one press. Tools -> AMS Link Fix. Delete the plugin when done.
 * Version:     1.3.0
 * Author:      Soth Kimleng
 * Requires PHP: 7.4
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * WHY (2026-10-27): education's seven news categories got the boss's typed
 * addresses (news/<name>/). The old DEFAULT category addresses
 * (/category/all-news/<slug>/ and the two nested national/international
 * paths) 301-forward to the new ones through Yoast's auto-created notes, so
 * these fixes remove a redirect hop rather than repair a 404 — and stop the
 * pages depending on those notes staying alive.
 *
 * Deliberately ABSENT from the map: the combined parent category
 * news-national-and-international-education-update. It got no typed address,
 * never moved, and links to its default address are current, not stale.
 *
 * What this does, and ALL it does:
 *   - looks through PUBLISHED pages' content for the exact old href values
 *     below;
 *   - shows what it found (which page, which replacement, how many) and
 *     changes nothing until the button is pressed;
 *   - on Apply: saves each page's original content to hidden meta
 *     (_ams_linkfix_original, written only once), then replaces the strings
 *     and updates the page;
 *   - Revert restores that original content, byte for byte.
 *
 * It never touches posts, drafts, menus, categories or addresses. The pages
 * here were all published long ago, so AMS Permalink treats them as frozen
 * and their own addresses cannot move from this save.
 */

const AMS_LINKFIX_META = '_ams_linkfix_original';

/** Old path => new path. The seven categories that moved on 2026-10-27 in
 *  every shape old page content was seen (or could be expected) to hold:
 *  the WordPress default (nested under all-news, with the full
 *  national-and-international middle segment for the two children), a
 *  shortened /category/all-news/<leaf>/ variant, a parentless
 *  /category/<leaf>/ variant, and the bare /<leaf>/ form. Matched only as
 *  complete href values, so nothing inside longer URLs (such as
 *  /category/all-news/news-skill-project/page/2/ or an article address like
 *  /news-skill-project/some-post/) can be caught by accident. */
function ams_linkfix_paths() {
	return array(
		// the two children of the combined national+international parent
		'/category/all-news/news-national-and-international-education-update/news-national-education/'      => '/news/local/',
		'/category/all-news/news-national-and-international-education-update/news-international-education/' => '/news/international/',
		'/category/all-news/news-national-education/'      => '/news/local/',
		'/category/all-news/news-international-education/' => '/news/international/',
		'/category/news-national-education/'               => '/news/local/',
		'/category/news-international-education/'          => '/news/international/',
		'/news-national-education/'                        => '/news/local/',
		'/news-international-education/'                   => '/news/international/',
		// the five categories directly under all-news
		'/category/all-news/news-life-education/'          => '/news/life-education/',
		'/category/all-news/news-skill-project/'           => '/news/skill-project/',
		'/category/all-news/news-outstdanding-youth/'      => '/news/outstanding-youth/',
		'/category/all-news/news-children-education/'      => '/news/children-education/',
		'/category/all-news/news-scholarships-news/'       => '/news/scholarship/',
		'/category/news-life-education/'                   => '/news/life-education/',
		'/category/news-skill-project/'                    => '/news/skill-project/',
		'/category/news-outstdanding-youth/'               => '/news/outstanding-youth/',
		'/category/news-children-education/'               => '/news/children-education/',
		'/category/news-scholarships-news/'                => '/news/scholarship/',
		'/news-life-education/'                            => '/news/life-education/',
		'/news-skill-project/'                             => '/news/skill-project/',
		'/news-outstdanding-youth/'                        => '/news/outstanding-youth/',
		'/news-children-education/'                        => '/news/children-education/',
		'/news-scholarships-news/'                         => '/news/scholarship/',
	);
}

/** The full find => replace table: absolute and relative href forms of every
 *  path pair, each with and without the trailing slash. */
function ams_linkfix_replacements() {
	$home = untrailingslashit( home_url() );
	$out  = array();
	foreach ( ams_linkfix_paths() as $old => $new ) {
		$old_bare = untrailingslashit( $old );
		$out[ 'href="' . $home . $old . '"' ]      = 'href="' . $home . $new . '"';
		$out[ 'href="' . $home . $old_bare . '"' ] = 'href="' . $home . $new . '"';
		$out[ 'href="' . $old . '"' ]              = 'href="' . $new . '"';
		$out[ 'href="' . $old_bare . '"' ]         = 'href="' . $new . '"';
	}
	return $out;
}

/** @return array page_id => array( find => count ) for pages holding work. */
function ams_linkfix_scan() {
	$found = array();
	$pages = get_posts( array(
		'post_type'      => 'page',
		'post_status'    => 'publish',
		'posts_per_page' => -1,
		'orderby'        => 'ID',
		'order'          => 'ASC',
	) );
	foreach ( $pages as $p ) {
		$hits = array();
		foreach ( ams_linkfix_replacements() as $find => $replace ) {
			$n = substr_count( $p->post_content, $find );
			if ( $n > 0 ) {
				$hits[ $find ] = $n;
			}
		}
		if ( $hits ) {
			$found[ $p->ID ] = $hits;
		}
	}
	return $found;
}

/** Apply every replacement to one page. Returns the number of replacements. */
function ams_linkfix_apply_one( $page_id ) {
	$page = get_post( $page_id );
	if ( ! $page || 'page' !== $page->post_type || 'publish' !== $page->post_status ) {
		return 0;
	}
	$content = $page->post_content;
	$total   = 0;
	foreach ( ams_linkfix_replacements() as $find => $replace ) {
		$content = str_replace( $find, $replace, $content, $n );
		$total  += $n;
	}
	if ( 0 === $total || $content === $page->post_content ) {
		return 0;
	}
	if ( ! get_post_meta( $page_id, AMS_LINKFIX_META, true ) ) {
		add_post_meta( $page_id, AMS_LINKFIX_META, wp_slash( $page->post_content ), true );
	}
	$r = wp_update_post( wp_slash( array( 'ID' => $page_id, 'post_content' => $content ) ), true );
	return is_wp_error( $r ) ? 0 : $total;
}

add_action( 'admin_menu', function () {
	add_management_page( 'AMS Link Fix', 'AMS Link Fix', 'manage_options', 'ams-link-fix', 'ams_linkfix_page' );
} );

add_action( 'admin_post_ams_linkfix_run', function () {
	if ( ! current_user_can( 'manage_options' ) ) {
		wp_die( 'Not allowed.' );
	}
	check_admin_referer( 'ams_linkfix_run' );
	$done = array();
	foreach ( array_keys( ams_linkfix_scan() ) as $page_id ) {
		$n = ams_linkfix_apply_one( $page_id );
		if ( $n > 0 ) {
			$done[] = $page_id . ':' . $n;
		}
	}
	wp_safe_redirect( add_query_arg(
		array( 'page' => 'ams-link-fix', 'applied' => implode( ',', $done ) ),
		admin_url( 'tools.php' )
	) );
	exit;
} );

add_action( 'admin_post_ams_linkfix_revert', function () {
	if ( ! current_user_can( 'manage_options' ) ) {
		wp_die( 'Not allowed.' );
	}
	check_admin_referer( 'ams_linkfix_revert' );
	$done  = array();
	$pages = get_posts( array(
		'post_type'      => 'page',
		'post_status'    => 'any',
		'posts_per_page' => -1,
		'meta_key'       => AMS_LINKFIX_META,
		'fields'         => 'ids',
	) );
	foreach ( $pages as $page_id ) {
		$original = get_post_meta( $page_id, AMS_LINKFIX_META, true );
		if ( '' !== $original ) {
			$r = wp_update_post( wp_slash( array( 'ID' => $page_id, 'post_content' => $original ) ), true );
			if ( ! is_wp_error( $r ) ) {
				delete_post_meta( $page_id, AMS_LINKFIX_META );
				$done[] = $page_id;
			}
		}
	}
	wp_safe_redirect( add_query_arg(
		array( 'page' => 'ams-link-fix', 'reverted' => implode( ',', $done ) ),
		admin_url( 'tools.php' )
	) );
	exit;
} );

function ams_linkfix_page() {
	if ( ! current_user_can( 'manage_options' ) ) {
		return;
	}
	echo '<div class="wrap"><h1>AMS Link Fix</h1>';

	if ( isset( $_GET['applied'] ) ) {
		$v = sanitize_text_field( wp_unslash( $_GET['applied'] ) );
		echo '<div class="notice notice-success"><p><strong>Applied.</strong> page:replacements &mdash; '
			. ( $v ? esc_html( $v ) : 'nothing needed changing' ) . '</p></div>';
	}
	if ( isset( $_GET['reverted'] ) ) {
		$v = sanitize_text_field( wp_unslash( $_GET['reverted'] ) );
		echo '<div class="notice notice-success"><p><strong>Reverted</strong> page(s): '
			. ( $v ? esc_html( $v ) : 'none had a saved original' ) . '</p></div>';
	}

	$found = ams_linkfix_scan();

	if ( $found ) {
		echo '<p>These <strong>published pages</strong> still hold old links. Nothing changes until you press Apply.</p>';
		foreach ( $found as $page_id => $hits ) {
			$page = get_post( $page_id );
			echo '<h2 style="margin-top:20px">' . esc_html( get_the_title( $page ) ) . ' (page ' . (int) $page_id . ') &mdash; <a href="'
				. esc_url( get_permalink( $page ) ) . '" target="_blank">view</a></h2>';
			echo '<table class="widefat striped" style="max-width:900px"><tbody>';
			foreach ( $hits as $find => $n ) {
				echo '<tr><td><code>' . esc_html( $find ) . '</code></td><td>' . (int) $n . '&times;</td></tr>';
			}
			echo '</tbody></table>';
		}
		echo '<form method="post" action="' . esc_url( admin_url( 'admin-post.php' ) ) . '" style="margin-top:16px">';
		echo '<input type="hidden" name="action" value="ams_linkfix_run" />';
		wp_nonce_field( 'ams_linkfix_run' );
		submit_button( 'Apply all fixes', 'primary', 'submit', false );
		echo '</form>';
		echo '<p>Every touched page&#8217;s original content is saved first and can be restored below. '
			. 'After applying: Clear Cache once, so the pages show the new links.</p>';
	} else {
		echo '<div class="notice notice-success inline"><p><strong>Clean.</strong> No published page holds any of the old links.</p></div>';
	}

	$backed = get_posts( array(
		'post_type'      => 'page',
		'post_status'    => 'any',
		'posts_per_page' => -1,
		'meta_key'       => AMS_LINKFIX_META,
		'fields'         => 'ids',
	) );
	if ( $backed ) {
		echo '<hr /><h2>Revert</h2><p>Saved originals exist for page(s): ' . esc_html( implode( ', ', array_map( 'intval', $backed ) ) ) . '</p>';
		echo '<form method="post" action="' . esc_url( admin_url( 'admin-post.php' ) ) . '">';
		echo '<input type="hidden" name="action" value="ams_linkfix_revert" />';
		wp_nonce_field( 'ams_linkfix_revert' );
		submit_button( 'Restore the original content of all pages above', 'secondary', 'submit', false );
		echo '</form>';
	}
	echo '</div>';
}
