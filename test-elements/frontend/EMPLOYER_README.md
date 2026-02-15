# Employer Flow Test Pages

HTML test pages for testing the employer flow in the backend system.

## Pages

1. **employer-index.html** - Login/Register page for employers
   - Register new employer account
   - Login with existing credentials
   - Automatically redirects to dashboard if already logged in

2. **employer-dashboard.html** - Main employer dashboard
   - View company information
   - Quick overview of recent job posts
   - Navigation to all features

3. **create-company.html** - Create/Edit company
   - Create new company (if employer doesn't have one)
   - Edit existing company information
   - One employer can only be in one company

4. **create-job-post.html** - Create/Edit job post
   - Create new job post
   - Edit existing job post (if ID provided in URL)
   - Weight distribution system (must total 100%)
   - Auto-create lookup data (location, category, employment type, etc.)
   - Add required skills

5. **view-job-posts.html** - View all company job posts
   - List all job posts from your company
   - View applications count for each post
   - Edit or delete job posts
   - Navigate to job post details

6. **view-job-post-details.html** - View job post details and applications
   - Complete job post information
   - List all applications for the job post
   - View applicant profiles and AI analysis results
   - Application status tracking

7. **browse-job-posts.html** - Browse all job posts in system
   - View all job posts from all companies
   - Filter by title and status
   - Public view of job market

## Features Tested

- ✅ Employer registration and login
- ✅ Company creation (one employer = one company)
- ✅ Company information update
- ✅ Job post creation with:
  - Auto-creation of location, category, employment type, experience level
  - Weight distribution (skills, education, experience = 100%)
  - Required skills (auto-created if not exist)
- ✅ Job post editing
- ✅ Job post deletion
- ✅ View company job posts
- ✅ View job post details
- ✅ View applications for each job post
- ✅ Browse all job posts in system

## API Endpoints Used

- `POST /auth/register` - Register new employer
- `POST /auth/login` - Login employer
- `POST /companies` - Create company
- `GET /companies/my` - Get my company
- `PATCH /companies/my` - Update my company
- `POST /job-posts` - Create job post
- `GET /job-posts/my-company` - Get my company's job posts
- `GET /job-posts` - Get all job posts
- `GET /job-posts/:id` - Get job post details
- `GET /job-posts/:id/applications` - Get applications for job post
- `PATCH /job-posts/:id` - Update job post
- `DELETE /job-posts/:id` - Delete job post

## Weight System

The weight system uses percentages that must add up to 100%:
- **Skills Weight**: Percentage for skill matching
- **Education Weight**: Percentage for education matching
- **Experience Weight**: Percentage for experience matching
- **Total must equal 100%**

## Auto-Creation Feature

When creating/editing job posts, the system automatically:
- Creates location if it doesn't exist (based on city, province, country)
- Creates category if it doesn't exist (by name)
- Creates employment type if it doesn't exist (by name)
- Creates experience level if it doesn't exist (by name)
- Creates skills if they don't exist (by name)

This eliminates the need to pre-populate lookup tables manually.

## Notes

- All pages require authentication (JWT token)
- Token is stored in localStorage
- If token is missing, user is redirected to login page
- API base URL is set to `http://localhost:3000/api/v1`
- Simple styling, no external dependencies
- Works best with modern browsers
