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

## Updating employee email

Deploy the `update-employee-email` Edge Function before using the email field
in **Dashboard SPV → Daftar Data Karyawan**:

```sh
supabase functions deploy update-employee-email
```

The function accepts requests only from an authenticated, active supervisor.
It updates both the employee record and the linked Supabase Auth account.
The new Auth email is confirmed immediately; the service-role key is read only
inside the Edge Function and must never be added to frontend environment
variables.

## Resetting employee passwords

Deploy the `update-employee-password` Edge Function to enable **Ganti** in the
SPV employee table:

```sh
supabase functions deploy update-employee-password
```

Only an authenticated, active supervisor can use it. The function changes the
linked Supabase Auth password and clears the legacy password value on the
employee profile; existing passwords are never returned or displayed.
