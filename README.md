# QuickFix-Crowd

QuickFix-Crowd is a community issue-reporting web app. Residents can report local problems, attach photos, search and filter reports, and support issues that need attention.

## Features

- Report potholes, waste, water leaks, streetlight problems, and safety concerns
- Upload an image or capture one with a webcam
- Search issues by title, description, location, or category
- Filter reports by pending, in-progress, and resolved status
- Support issues with a persistent local vote count
- Local signup, login, profile, and emergency contact information
- Optional Supabase integration for cloud authentication, database storage, votes, and photos

## Run locally

From this folder, start a static server:

```powershell
python -m http.server 5510
```

Open [http://localhost:5510/](http://localhost:5510/).

## Supabase setup

The app works locally with no configuration. To enable cloud mode:

1. Create a Supabase project.
2. Run `supabase-schema.sql` in the Supabase SQL Editor.
3. Create a public Storage bucket named `issue-photos`.
4. Copy the Project URL and public anon key into `supabase-config.js`.
5. Configure Storage policies for authenticated users before enabling photo uploads.

Never put a Supabase `service_role` key in browser code.

## Project files

- `QuickFix.html` - application markup
- `styles.css` - responsive styling
- `script.js` - application behavior and local/cloud data handling
- `supabase-config.js` - public Supabase configuration placeholder
- `supabase-schema.sql` - database tables and row-level security policies

## Deployment

This is a static site and can be deployed to Netlify, Vercel, or GitHub Pages. Upload the complete folder and use `index.html` as the entry point.

## Status

The local demo is tested and working. Cloud mode requires a configured Supabase project.
