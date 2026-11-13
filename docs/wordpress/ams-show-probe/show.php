<?php
/**
 * AMS Show Probe — show.php
 *
 * WHY (2026-11-11): on infotainment, wp-admin's TV Shows list, the edit screen
 * of some shows, and GET wp/v2/tv_show/<id> end in WordPress's "critical error"
 * page (221840, 181312, 14450, 229473 ...), while other shows load. WordPress
 * hides the real message; this file shows it.
 *
 * READ-ONLY. It reads post meta with SELECT, then renders each show the way
 * wp-admin / REST would (a GET, nothing saved). WordPress's own "critical
 * error" handler is switched off for THIS request only, so the real PHP error,
 * file and line are printed instead.
 *
 *   show.php?k=<token>            every tv_show: meta check, then a render test
 *   show.php?k=<token>&id=221840  one show only
 *   show.php?k=<token>&skip=1,2   skip shows already known to crash, to reach the rest
 *   show.php?k=<token>&movie=229471&ep=229474
 *        (v1.1) skip the show sweep; instead run the live theme's own program-
 *        page lookup (khi_*) for that movie, print the SQL it builds, the raw
 *        meta rows of the episode, and the source of the theme functions used.
 */

$AMS_TOKEN = '03ce673019f08b04ce';

header( 'Content-Type: text/plain; charset=utf-8' );
header( 'X-Robots-Tag: noindex, nofollow' );
header( 'Cache-Control: no-store' );

if ( ! isset( $_GET['k'] ) || ! hash_equals( $AMS_TOKEN, (string) $_GET['k'] ) ) {
	http_response_code( 403 );
	echo "forbidden\n";
	exit;
}
@set_time_limit( 120 );

// Print the real error instead of the "critical error" page — this request only.
define( 'WP_DISABLE_FATAL_ERROR_HANDLER', true );
$GLOBALS['ams_probe_step'] = 'loading WordPress';
register_shutdown_function( function () {
	$e = error_get_last();
	if ( $e && in_array( $e['type'], array( E_ERROR, E_PARSE, E_CORE_ERROR, E_COMPILE_ERROR, E_USER_ERROR, E_RECOVERABLE_ERROR ), true ) ) {
		echo "\n!!! FATAL during: " . $GLOBALS['ams_probe_step'] . "\n";
		echo '    message: ' . $e['message'] . "\n";
		echo '    file:    ' . $e['file'] . ':' . $e['line'] . "\n";
	}
	echo "\n-- end of report --\n";
} );

$warnings = array();
set_error_handler( function ( $no, $str, $file, $line ) use ( &$warnings ) {
	if ( count( $warnings ) < 40 ) {
		$warnings[] = '[' . $GLOBALS['ams_probe_step'] . '] ' . $str . ' @ ' . $file . ':' . $line;
	}
	return true;
}, E_ALL & ~E_DEPRECATED & ~E_USER_DEPRECATED );

$wp_load = '';
$dir     = __DIR__;
for ( $i = 0; $i < 6; $i++ ) {
	$dir = dirname( $dir );
	if ( file_exists( $dir . '/wp-load.php' ) ) {
		$wp_load = $dir . '/wp-load.php';
		break;
	}
}
if ( ! $wp_load ) {
	echo 'could not locate wp-load.php from ' . __DIR__ . "\n";
	exit;
}
require $wp_load;

global $wpdb, $wp_version;

echo "AMS Show Probe — " . home_url() . "\n";
echo 'PHP ' . PHP_VERSION . ' | WordPress ' . $wp_version . "\n";
foreach ( (array) get_option( 'active_plugins', array() ) as $p ) {
	if ( preg_match( '/masvideos|vodi|khi|kh-|ams-frontend|ams-fast/i', $p ) ) {
		$data = function_exists( 'get_file_data' ) ? get_file_data( WP_PLUGIN_DIR . '/' . $p, array( 'v' => 'Version' ) ) : array( 'v' => '?' );
		echo '  plugin ' . $p . ' ' . $data['v'] . "\n";
	}
}
echo '  theme ' . get_stylesheet() . ' (parent ' . get_template() . ")\n\n";

// ---- v1.1: program page lookup -------------------------------------------------
if ( isset( $_GET['movie'] ) ) {
	$movie_id = (int) $_GET['movie'];
	$ep_id    = isset( $_GET['ep'] ) ? (int) $_GET['ep'] : 0;
	echo "== Program page lookup for movie #$movie_id\n";
	$mp = get_post( $movie_id );
	echo '  movie: ' . ( $mp ? $mp->post_status . ' "' . $mp->post_title . '" slug=' . $mp->post_name : 'NOT FOUND' ) . "\n";
	echo '  _khi_tv_show_id meta: ' . json_encode( get_post_meta( $movie_id, '_khi_tv_show_id' ) ) . "\n";

	if ( $ep_id ) {
		echo "\n  episode #$ep_id raw meta rows:\n";
		$rows = $wpdb->get_results( $wpdb->prepare( "SELECT meta_id, meta_key, meta_value FROM {$wpdb->postmeta} WHERE post_id = %d ORDER BY meta_key, meta_id", $ep_id ) );
		foreach ( $rows as $r ) {
			echo '    ' . $r->meta_id . ' ' . $r->meta_key . ' = ' . json_encode( mb_substr( $r->meta_value, 0, 90 ) ) . "\n";
		}
		$ep = get_post( $ep_id );
		echo '    post: ' . ( $ep ? $ep->post_status . ' type=' . $ep->post_type . ' date=' . $ep->post_date : 'NOT FOUND' ) . "\n";
	}

	$steps = array();
	foreach ( array( 'khi_show_id_for_movie', 'khi_tv_show_has_episodes', 'khi_resolve_watch_state', 'khi_watch_render_data', 'khi_watch_cache_key', 'khi_show_id_for_queried_object' ) as $fn ) {
		if ( function_exists( $fn ) ) {
			$rf = new ReflectionFunction( $fn );
			$steps[ $fn ] = $rf;
			echo "\n  $fn defined in " . str_replace( ABSPATH, '', $rf->getFileName() ) . ':' . $rf->getStartLine() . "\n";
		} else {
			echo "\n  $fn NOT DEFINED\n";
		}
	}

	try {
		$GLOBALS['ams_probe_step'] = 'khi_show_id_for_movie';
		$show_id = function_exists( 'khi_show_id_for_movie' ) ? khi_show_id_for_movie( $movie_id ) : 0;
		echo "\n  khi_show_id_for_movie() => " . var_export( $show_id, true ) . "\n";
		if ( function_exists( 'khi_tv_show_has_episodes' ) && $show_id ) {
			echo '  khi_tv_show_has_episodes() => ' . var_export( khi_tv_show_has_episodes( $show_id ), true ) . "\n";
		}
		if ( function_exists( 'khi_resolve_watch_state' ) && $show_id ) {
			$GLOBALS['ams_probe_step'] = 'khi_resolve_watch_state';
			$sql_seen = array();
			$cap = function ( $sql ) use ( &$sql_seen ) {
				if ( false !== strpos( $sql, '_tv_show' ) ) {
					$sql_seen[] = preg_replace( '/\s+/', ' ', $sql );
				}
				return $sql;
			};
			add_filter( 'query', $cap );
			$st = khi_resolve_watch_state( (int) $show_id, $ep_id, null );
			remove_filter( 'query', $cap );
			echo '  resolve(show, ep=0)   => seasons ' . json_encode( $st['seasons'] ) . ', current_season ' . var_export( $st['current_season'], true ) . ', episodes ' . count( $st['episodes_in_season'] ) . ', current ' . ( $st['current_episode'] ? $st['current_episode']->ID : 'none' ) . "\n";
			foreach ( $sql_seen as $q ) {
				echo '    SQL: ' . mb_substr( $q, 0, 900 ) . "\n";
			}
			if ( $ep_id ) {
				$st2 = khi_resolve_watch_state( (int) $show_id, $ep_id, null );
				echo '  resolve(show, ep=' . $ep_id . ') => current_season ' . var_export( $st2['current_season'], true ) . ', episodes ' . count( $st2['episodes_in_season'] ) . ', current ' . ( $st2['current_episode'] ? $st2['current_episode']->ID : 'none' ) . "\n";
			}
		}
		if ( function_exists( 'khi_watch_cache_key' ) && $show_id ) {
			$key  = khi_watch_cache_key( (int) $show_id, null, 0 );
			$file = function_exists( 'khi_watch_cache_file' ) ? khi_watch_cache_file( $key ) : '';
			echo '  theme watch cache for the bare page: ' . ( $file && file_exists( $file ) ? 'EXISTS, ' . ( time() - filemtime( $file ) ) . 's old' : 'none' ) . "\n";
		}
	} catch ( Throwable $t ) {
		echo "\n!!! " . get_class( $t ) . ' during ' . $GLOBALS['ams_probe_step'] . ': ' . $t->getMessage() . ' @ ' . $t->getFile() . ':' . $t->getLine() . "\n";
	}

	echo "\n== Live source of the theme functions used\n";
	foreach ( $steps as $fn => $rf ) {
		$lines = @file( $rf->getFileName() );
		if ( $lines ) {
			echo "\n--- $fn (" . str_replace( ABSPATH, '', $rf->getFileName() ) . ':' . $rf->getStartLine() . "-" . $rf->getEndLine() . ")\n";
			echo implode( '', array_slice( $lines, $rf->getStartLine() - 1, $rf->getEndLine() - $rf->getStartLine() + 1 ) );
		}
	}
	$GLOBALS['ams_probe_step'] = 'finished';
	if ( $warnings ) {
		echo "\n== Warnings seen\n" . implode( "\n", $warnings ) . "\n";
	}
	exit;
}

// ---- which shows -------------------------------------------------------------
$only = isset( $_GET['id'] ) ? (int) $_GET['id'] : 0;
$skip = isset( $_GET['skip'] ) ? array_map( 'intval', explode( ',', (string) $_GET['skip'] ) ) : array();
$ids  = $only ? array( $only ) : array_map( 'intval', $wpdb->get_col(
	"SELECT ID FROM {$wpdb->posts} WHERE post_type = 'tv_show' AND post_status IN ('publish','draft','private','pending','future') ORDER BY ID DESC"
) );

// ---- 1. meta check: pure SELECTs, cannot crash -------------------------------
echo "== 1. Stored data per show (read straight from the database)\n";
foreach ( $ids as $id ) {
	$row = $wpdb->get_row( $wpdb->prepare( "SELECT post_status, post_title FROM {$wpdb->posts} WHERE ID = %d", $id ) );
	echo "\n#$id [" . ( $row ? $row->post_status : '?' ) . '] ' . ( $row ? $row->post_title : '' ) . "\n";
	$metas = $wpdb->get_results( $wpdb->prepare( "SELECT meta_key, meta_value FROM {$wpdb->postmeta} WHERE post_id = %d ORDER BY meta_key", $id ) );
	foreach ( $metas as $m ) {
		$v      = $m->meta_value;
		$isser  = is_serialized( $v );
		$broken = $isser && false === @unserialize( $v ) && 'b:0;' !== $v;
		if ( '_seasons' === $m->meta_key ) {
			echo '  _seasons: ' . strlen( $v ) . ' bytes, ' . ( $isser ? ( $broken ? 'SERIALIZED BUT BROKEN (cannot be read back)' : 'serialized, reads fine' ) : 'NOT serialized: ' . substr( $v, 0, 80 ) ) . "\n";
			$s = $broken ? null : maybe_unserialize( $v );
			if ( is_array( $s ) ) {
				foreach ( $s as $i => $season ) {
					if ( ! is_array( $season ) ) {
						echo "    season[$i]: NOT AN ARRAY (" . gettype( $season ) . ")\n";
						continue;
					}
					$desc = array();
					foreach ( $season as $k => $sv ) {
						$desc[] = $k . '=' . ( is_array( $sv ) ? 'array(' . count( $sv ) . ')' : gettype( $sv ) . ':' . ( is_scalar( $sv ) ? '"' . mb_substr( (string) $sv, 0, 30 ) . '"' : '' ) );
					}
					echo "    season[$i]: " . implode( ', ', $desc ) . "\n";
				}
			}
		} elseif ( $broken ) {
			echo '  ' . $m->meta_key . ': SERIALIZED BUT BROKEN, ' . strlen( $v ) . " bytes\n";
		}
	}
	if ( ! array_filter( $metas, function ( $m ) { return '_seasons' === $m->meta_key; } ) ) {
		echo "  _seasons: (none)\n";
	}
}

// ---- 2. render test: what wp-admin / REST do with the show -------------------
echo "\n\n== 2. Render test (a crash stops the report and prints the real error)\n";
$admins = get_users( array( 'role' => 'administrator', 'number' => 1, 'fields' => 'ID' ) );
if ( $admins ) {
	wp_set_current_user( (int) $admins[0] ); // read-only GETs below; lets drafts render like wp-admin does
}
foreach ( $ids as $id ) {
	if ( in_array( $id, $skip, true ) ) {
		echo "#$id skipped\n";
		continue;
	}
	echo "#$id ";
	try {
		if ( function_exists( 'masvideos_get_tv_show' ) ) {
			$GLOBALS['ams_probe_step'] = "masvideos_get_tv_show($id)";
			$show = masvideos_get_tv_show( $id );
			if ( $show && method_exists( $show, 'get_seasons' ) ) {
				$GLOBALS['ams_probe_step'] = "tv_show($id)->get_seasons()";
				$show->get_seasons();
			}
			echo 'object ok; ';
		}
		$GLOBALS['ams_probe_step'] = "REST GET /wp/v2/tv_show/$id";
		$res = rest_do_request( new WP_REST_Request( 'GET', '/wp/v2/tv_show/' . $id ) );
		echo 'REST ' . $res->get_status() . "\n";
	} catch ( Throwable $t ) {
		echo "\n!!! " . get_class( $t ) . ' during ' . $GLOBALS['ams_probe_step'] . "\n";
		echo '    message: ' . $t->getMessage() . "\n";
		echo '    file:    ' . $t->getFile() . ':' . $t->getLine() . "\n";
		foreach ( array_slice( $t->getTrace(), 0, 8 ) as $f ) {
			echo '      at ' . ( isset( $f['class'] ) ? $f['class'] . '::' : '' ) . $f['function'] . ' ' . ( isset( $f['file'] ) ? $f['file'] . ':' . $f['line'] : '' ) . "\n";
		}
	}
	@flush();
}
$GLOBALS['ams_probe_step'] = 'finished';

if ( $warnings ) {
	echo "\n== 3. Warnings seen (first 40)\n" . implode( "\n", $warnings ) . "\n";
}
