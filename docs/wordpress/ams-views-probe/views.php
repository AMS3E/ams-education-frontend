<?php
/**
 * AMS Views Probe — views.php
 *
 * WHY (2026-11-11): the dashboard's charts stop at 90 days because a 365-day
 * roll-up of WordPress Popular Posts' summary table measured 57 SECONDS. Before
 * building a "daily totals" table (fast-api) we check the cheaper cure first:
 * is the table missing an index, or is the index there but not enough?
 *
 * READ-ONLY. Every statement is SHOW, EXPLAIN or SELECT. The timed sums carry
 * a 45-second database-side stop (MySQL MAX_EXECUTION_TIME hint, or MariaDB's
 * max_statement_time), under the web server's usual 60-second wait, so even
 * &long=1 cannot run away or end in a gateway error.
 *
 *   /wp-content/plugins/ams-views-probe/views.php?k=<token>          everything, 30 + 90 days
 *   /wp-content/plugins/ams-views-probe/views.php?k=<token>&long=1   ONLY the 365-day site sum
 */

$AMS_TOKEN = '992da1bd270d6cb7f1';

header( 'Content-Type: text/plain; charset=utf-8' );
header( 'X-Robots-Tag: noindex, nofollow' );
header( 'Cache-Control: no-store' );

if ( ! isset( $_GET['k'] ) || ! hash_equals( $AMS_TOKEN, (string) $_GET['k'] ) ) {
	http_response_code( 403 );
	echo "forbidden\n";
	exit;
}
$long = ! empty( $_GET['long'] );
@set_time_limit( 150 );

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
define( 'SHORTINIT', true );
require $wp_load;

global $wpdb;
if ( ! isset( $wpdb ) || ! is_object( $wpdb ) ) {
	echo "no \$wpdb under SHORTINIT\n";
	exit;
}

$S     = $wpdb->prefix . 'popularpostssummary';
$P     = $wpdb->posts ? $wpdb->posts : $wpdb->prefix . 'posts';
$out   = array();
$say   = function ( $line = '' ) use ( &$out ) {
	$out[] = $line;
};
$ms    = function ( $s ) {
	return number_format( $s * 1000, 0 ) . ' ms';
};
$num   = function ( $n ) {
	return number_format( (float) $n );
};
$mb    = function ( $b ) {
	return number_format( $b / 1048576, 1 ) . ' MB';
};

$say( '==== AMS VIEWS PROBE ' . str_repeat( '=', 44 ) );
$say( 'Site:      ' . ( isset( $_SERVER['HTTP_HOST'] ) ? $_SERVER['HTTP_HOST'] : '?' ) );
$version = (string) $wpdb->get_var( 'SELECT VERSION()' );
$maria   = false !== stripos( $version, 'mariadb' );
$say( 'Database:  ' . $version . ( $maria ? '  (MariaDB)' : '  (MySQL)' ) );
$say( 'PHP:       ' . PHP_VERSION );
$say();

/* ---- the table: does it exist, how big, which engine ---- */
$exists = $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', $S ) );
if ( ! $exists ) {
	$say( "Table $S does NOT exist. Nothing to measure." );
	echo implode( "\n", $out ) . "\n";
	exit;
}
$info = $wpdb->get_row(
	$wpdb->prepare(
		'SELECT ENGINE, TABLE_ROWS, DATA_LENGTH, INDEX_LENGTH, ROW_FORMAT
		 FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = %s',
		$S
	)
);
$say( "---- 1. The table ($S)" );
if ( $info ) {
	$say( 'Engine:        ' . $info->ENGINE . '   row format: ' . $info->ROW_FORMAT );
	$say( 'Rows (approx): ' . $num( $info->TABLE_ROWS ) );
	$say( 'Data:          ' . $mb( $info->DATA_LENGTH ) . '   indexes: ' . $mb( $info->INDEX_LENGTH ) );
}
$bp = $wpdb->get_row( "SHOW VARIABLES LIKE 'innodb_buffer_pool_size'" );
if ( $bp ) {
	$say( 'InnoDB buffer pool (database memory cache): ' . $mb( $bp->Value ) );
}
$say();

/* ---- indexes ---- */
$say( '---- 2. Indexes (the "page numbers")' );
$idx  = $wpdb->get_results( "SHOW INDEX FROM $S" );
$keys = array();
foreach ( (array) $idx as $r ) {
	$keys[ $r->Key_name ][ (int) $r->Seq_in_index ] = $r->Column_name;
}
foreach ( $keys as $name => $cols ) {
	ksort( $cols );
	$say( sprintf( '  %-22s (%s)', $name, implode( ', ', $cols ) ) );
}
$has_dt_first = false;
$covering     = false;
foreach ( $keys as $cols ) {
	ksort( $cols );
	$cols = array_values( $cols );
	if ( 'view_datetime' === $cols[0] ) {
		$has_dt_first = true;
		if ( in_array( 'pageviews', $cols, true ) ) {
			$covering = true;
		}
	}
}
$say( '  -> an index that starts with view_datetime: ' . ( $has_dt_first ? 'YES' : 'NO' ) );
$say( '  -> one that also holds pageviews (answers the sum without opening rows): ' . ( $covering ? 'YES' : 'NO' ) );
$say();
$create = $wpdb->get_row( "SHOW CREATE TABLE $S", ARRAY_N );
if ( $create ) {
	$say( 'Table definition:' );
	$say( $create[1] );
	$say();
}

/* ---- the data's reach ---- */
$say( '---- 3. How far back the views go' );
$t      = microtime( true );
$bounds = $wpdb->get_row( "SELECT MIN(view_datetime) a, MAX(view_datetime) b FROM $S" );
$say( 'Oldest: ' . ( $bounds ? $bounds->a : '?' ) . '   newest: ' . ( $bounds ? $bounds->b : '?' ) . '   (' . $ms( microtime( true ) - $t ) . ')' );
$say();

/* ---- the timed sums: the chart's own query ---- */
$today = (string) $wpdb->get_var( 'SELECT CURDATE()' );
$wrap  = function ( $sql ) use ( $maria ) {
	return $maria
		? 'SET STATEMENT max_statement_time=45 FOR ' . $sql
		: preg_replace( '/^SELECT/', 'SELECT /*+ MAX_EXECUTION_TIME(45000) */', $sql, 1 );
};
$run   = function ( $label, $sql ) use ( $wpdb, $wrap, $ms, $say, $num ) {
	$wpdb->suppress_errors( true );
	$t    = microtime( true );
	$rows = $wpdb->get_results( $wrap( $sql ) );
	$took = microtime( true ) - $t;
	$err  = $wpdb->last_error;
	$wpdb->suppress_errors( false );
	if ( $err ) {
		$say( sprintf( '  %-44s STOPPED after %s (%s)', $label, $ms( $took ), $err ) );
		return;
	}
	$sum = 0;
	foreach ( (array) $rows as $r ) {
		$sum += isset( $r->v ) ? (float) $r->v : 0;
	}
	$say( sprintf( '  %-44s %9s   %s rows back, %s views', $label, $ms( $took ), $num( count( (array) $rows ) ), $num( $sum ) ) );
};
$daily  = function ( $days ) use ( $S ) {
	$from = gmdate( 'Y-m-d', strtotime( "-$days days" ) ) . ' 00:00:00';
	return "SELECT SQL_NO_CACHE DATE(view_datetime) d, SUM(pageviews) v FROM $S WHERE view_datetime >= '$from' GROUP BY DATE(view_datetime)";
};
$arts   = function ( $days ) use ( $S, $P ) {
	$from = gmdate( 'Y-m-d', strtotime( "-$days days" ) ) . ' 00:00:00';
	return "SELECT SQL_NO_CACHE DATE(s.view_datetime) d, SUM(s.pageviews) v FROM $S s INNER JOIN $P p ON p.ID = s.postid
	        WHERE p.post_type = 'post' AND p.post_status = 'publish' AND s.view_datetime >= '$from' GROUP BY DATE(s.view_datetime)";
};
$counts = function ( $days ) use ( $S ) {
	$from = gmdate( 'Y-m-d', strtotime( "-$days days" ) ) . ' 00:00:00';
	return "SELECT SQL_NO_CACHE COUNT(*) v FROM $S WHERE view_datetime >= '$from'";
};

$say( '---- 4. Timings (the chart\'s real queries; database clock says today is ' . $today . ')' );
if ( $long ) {
	// One query only, so the page answers inside the web server's wait.
	$run( 'site views per day, 365 days', $daily( 365 ) );
} else {
	foreach ( array( 30, 90 ) as $d ) {
		$run( "rows in the last $d days (count)", $counts( $d ) );
		$run( "site views per day, $d days", $daily( $d ) );
		$run( "article views per day, $d days (join)", $arts( $d ) );
	}
	$say( '  (open the address again with &long=1 to time the 365-day sum on its own; it stops itself at 45 s)' );
}
$say();

/* ---- how the database plans it ---- */
$say( '---- 5. The database\'s plan for the 90-day sums (EXPLAIN)' );
foreach ( array( 'site' => $daily( 90 ), 'articles' => $arts( 90 ) ) as $label => $sql ) {
	$plan = $wpdb->get_results( 'EXPLAIN ' . $sql );
	foreach ( (array) $plan as $p ) {
		$say( sprintf( '  %-9s table=%s type=%s key=%s rows=%s extra=%s', $label, $p->table, $p->type, $p->key ? $p->key : '-', $num( $p->rows ), $p->Extra ) );
	}
}
$say();
$say( '==== end. Nothing was changed. ' . str_repeat( '=', 34 ) );

echo implode( "\n", $out ) . "\n";
