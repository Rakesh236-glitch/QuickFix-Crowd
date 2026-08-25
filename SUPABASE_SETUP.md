# Supabase setup

1. Create a project at https://supabase.com.
2. Open SQL Editor and run `supabase-schema.sql`.
3. In Project Settings > API, copy the Project URL and the publishable/anon key into `supabase-config.js`.
4. Never copy the `service_role` key into this project or expose it in browser code.
5. The current page remains a local demo until the data functions in `script.js` are switched to Supabase queries.

Recommended next integration steps:

- Replace localStorage user signup/login with `supabase.auth.signUp`, `signInWithPassword`, and `signOut`.
- Load issues with `supabase.from('issues').select(...)`.
- Insert reports with `supabase.from('issues').insert(...)`.
- Replace support increments with `issue_votes` inserts and a count query.
- Store photos in a Supabase Storage bucket and save the returned path on the issue.
