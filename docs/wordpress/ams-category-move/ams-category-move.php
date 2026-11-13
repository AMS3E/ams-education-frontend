<?php
/**
 * Plugin Name: AMS Category Move
 * Description: Append-only category adds for the movie-and-music fold-in, from Tools -> AMS Category Move. Two jobs: every article in ភាពយន្តនិងតន្រ្តី (news) also gets ព័ត៌មានកម្សាន្ត (entertainment-news), and every article in its reports twin also gets entertainment-news-reports. It can only ADD those categories. It removes nothing, deletes nothing, and never writes an article's address. When a counter reaches zero, delete that old category by hand, then deactivate and delete this plugin.
 * Version:     1.1.0
 * Author:      Soth Kimleng
 * Requires PHP: 7.4
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * WHY THIS EXISTS (2026-10-26)
 *
 * The boss folded ភាពយន្តនិងតន្រ្តី into ព័ត៌មានកម្សាន្ត - on the news branch
 * AND on the reports branch. Doing that by hand means Bulk Edit, where one
 * wrong click on the three-state checkbox REMOVES a category from a hundred
 * posts at once (it happened: the count dropped 1,134 -> 1,129 on the first
 * try), and where BOTH targets show the same Khmer name ព័ត៌មានកម្សាន្ត, one
 * per branch - a misclick waiting to happen.
 *
 * This plugin is the boring, safe version of that clicking:
 *   - each press of a button finds articles that are in that pair's source
 *     category but not yet in its target, and ADDS the target to them;
 *   - append-only: the only write in this file is wp_set_object_terms()
 *     with $append = true, which cannot take a category away;
 *   - no bookkeeping: every press re-asks the database who is still
 *     missing the target, so nothing is skipped and nothing is counted
 *     twice, however many times the page is opened or abandoned;
 *   - addresses are not this plugin's business. Frozen articles (published
 *     before AMS Permalink was switched on) keep their address, nothing
 *     here touches them. The few articles AMS Permalink manages may get a
 *     recomputed address from AMS Permalink itself when the category is
 *     added - with the old address saved and forwarding, as always.
 *
 * Deleting an emptied source category stays a HUMAN step on the Categories
 * screen, after the owner has checked the result - and after the menus and
 * landing-page blocks that still point at it are re-aimed (see
 * docs/category-restructure.md: that is why the 2026-08-21 session renamed
 * the news category instead of deleting it).
 */

/** source slug => target slug. Slugs, not ids, so the same zip works on the
 *  practice copy and on live. */
const AMS_CATMOVE_PAIRS = array(
	'entertainment-movie-and-music-news' => 'entertainment-news',         // news branch
	'movie-and-music-reports'            => 'entertainment-news-reports', // reports branch
);
const AMS_CATMOVE_BATCH  = 100; // articles per press of a button
const AMS_CATMOVE_BUDGET = 20;  // seconds per press, well under PHP's 30

/** Drafts and scheduled articles move too; trash is left alone (deleting the
 *  category later strips it from trashed posts anyway). */
function ams_catmove_statuses() {
	return array( 'publish', 'future', 'draft', 'pending', 'private' );
}

/** @return array{0:?WP_Term,1:?WP_Term} source and target, or null when missing. */
function ams_catmove_terms( $source_slug ) {
	$target_slug = AMS_CATMOVE_PAIRS[ $source_slug ] ?? '';
	$source      = get_term_by( 'slug', $source_slug, 'category' );
	$target      = get_term_by( 'slug', $target_slug, 'category' );
	return array( $source instanceof WP_Term ? $source : null, $target instanceof WP_Term ? $target : null );
}

/** Articles in the source category; with $missing_target, only those the
 *  target still has to be added to. include_children off: exact terms only. */
function ams_catmove_query( $source, $target, $missing_target, $per_page ) {
	$tax = array(
		array(
			'taxonomy'         => 'category',
			'field'            => 'term_id',
			'terms'            => (int) $source->term_id,
			'include_children' => false,
		),
	);
	if ( $missing_target ) {
		$tax['relation'] = 'AND';
		$tax[]           = array(
			'taxonomy'         => 'category',
			'field'            => 'term_id',
			'terms'            => (int) $target->term_id,
			'operator'         => 'NOT IN',
			'include_children' => false,
		);
	}
	return new WP_Query( array(
		'post_type'        => 'post',
		'post_status'      => ams_catmove_statuses(),
		'posts_per_page'   => $per_page,
		'orderby'          => 'ID',
		'order'            => 'ASC',
		'fields'           => 'ids',
		'tax_query'        => $tax,
		'suppress_filters' => false,
	) );
}

function ams_catmove_count( $source, $target, $missing_target ) {
	$q = ams_catmove_query( $source, $target, $missing_target, 1 );
	return (int) $q->found_posts;
}

add_action( 'admin_menu', function () {
	add_management_page(
		'AMS Category Move',
		'AMS Category Move',
		'manage_options',
		'ams-category-move',
		'ams_catmove_page'
	);
} );

/** A button's work. Runs on admin-post.php, then returns to the page. */
add_action( 'admin_post_ams_catmove_run', function () {
	if ( ! current_user_can( 'manage_options' ) ) {
		wp_die( 'Not allowed.' );
	}
	check_admin_referer( 'ams_catmove_run' );

	$source_slug = isset( $_POST['pair'] ) ? sanitize_title( wp_unslash( $_POST['pair'] ) ) : '';
	if ( ! isset( AMS_CATMOVE_PAIRS[ $source_slug ] ) ) {
		wp_die( 'Unknown pair.' );
	}
	list( $source, $target ) = ams_catmove_terms( $source_slug );

	$added = 0;
	if ( $source && $target ) {
		$started = microtime( true );
		$ids     = ams_catmove_query( $source, $target, true, AMS_CATMOVE_BATCH )->posts;
		wp_defer_term_counting( true );
		foreach ( $ids as $id ) {
			$r = wp_set_object_terms( (int) $id, array( (int) $target->term_id ), 'category', true ); // append: ADD only
			if ( ! is_wp_error( $r ) ) {
				$added++;
			}
			if ( ( microtime( true ) - $started ) > AMS_CATMOVE_BUDGET ) {
				break; // out of time for this press; the counter shows what is left
			}
		}
		wp_defer_term_counting( false ); // writes the per-category counts once
	}

	$left = ( $source && $target ) ? ams_catmove_count( $source, $target, true ) : -1;
	wp_safe_redirect( add_query_arg(
		array( 'page' => 'ams-category-move', 'pair' => $source_slug, 'added' => $added, 'left' => $left ),
		admin_url( 'tools.php' )
	) );
	exit;
} );

function ams_catmove_page() {
	if ( ! current_user_can( 'manage_options' ) ) {
		return;
	}
	echo '<div class="wrap"><h1>AMS Category Move</h1>';

	if ( isset( $_GET['added'], $_GET['pair'] ) ) {
		echo '<div class="notice notice-success"><p><strong>' . (int) $_GET['added']
			. '</strong> article(s) were covered on that press (<code>'
			. esc_html( sanitize_title( wp_unslash( $_GET['pair'] ) ) ) . '</code>).</p></div>';
	}

	$all_done = true;
	foreach ( array_keys( AMS_CATMOVE_PAIRS ) as $source_slug ) {
		list( $source, $target ) = ams_catmove_terms( $source_slug );
		echo '<h2 style="margin-top:28px">' . esc_html( $source_slug ) . ' &rarr; ' . esc_html( AMS_CATMOVE_PAIRS[ $source_slug ] ) . '</h2>';

		if ( ! $source || ! $target ) {
			$all_done = false;
			echo '<div class="notice notice-error inline"><p>Category not found on this site: ';
			echo ! $source ? '<code>' . esc_html( $source_slug ) . '</code> ' : '';
			echo ! $target ? '<code>' . esc_html( AMS_CATMOVE_PAIRS[ $source_slug ] ) . '</code>' : '';
			echo '. Nothing to do for this pair.</p></div>';
			continue;
		}

		$total = ams_catmove_count( $source, $target, false );
		$left  = ams_catmove_count( $source, $target, true );

		echo '<table class="widefat striped" style="max-width:720px"><tbody>';
		echo '<tr><td>From (kept until you delete it)</td><td><strong>' . esc_html( $source->name )
			. '</strong> <code>' . esc_html( $source->slug ) . '</code></td></tr>';
		echo '<tr><td>Adds</td><td><strong>' . esc_html( $target->name )
			. '</strong> <code>' . esc_html( $target->slug ) . '</code></td></tr>';
		echo '<tr><td>Articles in the source (drafts and scheduled included)</td><td><strong>'
			. number_format_i18n( $total ) . '</strong></td></tr>';
		echo '<tr><td>Still missing the target</td><td><strong>'
			. number_format_i18n( $left ) . '</strong></td></tr>';
		echo '</tbody></table>';

		if ( $left > 0 ) {
			$all_done = false;
			echo '<form method="post" action="' . esc_url( admin_url( 'admin-post.php' ) ) . '" style="margin-top:12px">';
			echo '<input type="hidden" name="action" value="ams_catmove_run" />';
			echo '<input type="hidden" name="pair" value="' . esc_attr( $source_slug ) . '" />';
			wp_nonce_field( 'ams_catmove_run' );
			submit_button( 'Add to the next ' . min( AMS_CATMOVE_BATCH, $left ) . ' article(s)', 'primary', 'submit', false );
			echo '</form>';
		} else {
			echo '<p><strong>Done.</strong> Every article in ' . esc_html( $source->name )
				. ' <code>' . esc_html( $source->slug ) . '</code> also has the target.</p>';
		}
	}

	echo '<hr style="margin-top:28px" /><p>Each press only <strong>adds</strong> the pair&#8217;s target category; it cannot remove '
		. 'a category or change an address. Closing this page loses nothing - the counters are re-counted from the database every time.</p>';
	if ( $all_done ) {
		echo '<p><strong>Both pairs done.</strong> Finish by hand, in this order:</p><ol>'
			. '<li>Re-aim the menus and landing-page blocks that still use the old categories '
			. '(see docs/category-restructure.md) - BEFORE any delete.</li>'
			. '<li>Posts &rarr; Categories &rarr; delete the emptied source categories '
			. '(articles keep their other categories and their addresses).</li>'
			. '<li>Clear Cache once, so category pages show the moved articles.</li>'
			. '<li>Deactivate and delete this plugin.</li></ol>';
	}
	echo '</div>';
}
