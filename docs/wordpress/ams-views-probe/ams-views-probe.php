<?php
/**
 * Plugin Name: AMS Views Probe (TEMPORARY DIAGNOSTIC)
 * Description: Read-only report on the WordPress Popular Posts view table: its
 *              indexes, size and how long the dashboard's sums take at 30 / 90
 *              (and, on request, 365) days. INSTALL BUT DO NOT ACTIVATE.
 * Version:     1.0
 * Author:      Soth Kimleng
 *
 * This file does nothing. The report is the sibling file views.php, reached
 * directly over HTTP (it never goes through WordPress's plugins or theme):
 *
 *   https://<site>/wp-content/plugins/ams-views-probe/views.php?k=992da1bd270d6cb7f1
 *   ... &long=1   times ONLY the 365-day sum (stopped by the database at 45 s)
 *
 * Leaving it deactivated means it costs every other request nothing. Delete it
 * when the numbers are in.
 */

// Intentionally does nothing when loaded by WordPress.
