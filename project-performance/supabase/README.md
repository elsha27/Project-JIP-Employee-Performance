# Daily location requirement

Before deploying the app changes, run
`migrations/20261229000000_daily_location_geofence.sql` in the Supabase SQL
Editor.

After applying the migration, sign in as a supervisor and open **Dashboard
SPV → Lokasi Daily**. Configure the office pin and radius. The pin can be
entered as coordinates, populated from the supervisor's current location, or
read from a Google Maps link containing the coordinates.

Admin, Drafter, and Lapangan users must grant browser/device location access
and be inside the configured radius to open a daily page or submit a daily
report. Each new office and field report stores the submitted coordinates,
distance from the office, and reported GPS accuracy.
