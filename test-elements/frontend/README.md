# Applicant Flow Test Pages

Simple HTML test pages for testing the applicant flow in the backend system.

## Pages

1. **index.html** - Login/Register page
   - Register new applicant account
   - Login with existing credentials
   - Automatically redirects to dashboard if already logged in

2. **dashboard.html** - Main dashboard
   - Quick overview of profile status
   - Navigation to all features
   - Quick action buttons

3. **update-profile.html** - Update user information
   - Update first name, last name, phone
   - Update profile picture URL
   - Updates user table data

4. **upload-resume.html** - Upload and process resume
   - Drag and drop or select PDF file
   - Automatically extracts resume data using AI
   - Creates/updates profile with experiences, education, and skills
   - Redirects to view profile after successful upload

5. **view-profile.html** - View complete profile
   - Displays all profile information
   - Shows user info, summary, experiences, education, skills
   - Toggle searchable status
   - Visual representation of all data

## Setup

1. Make sure your backend is running on `http://localhost:3000`
2. Open `index.html` in a web browser
3. The pages use localStorage to store JWT tokens

## Features Tested

- ✅ User registration (APPLICANT role)
- ✅ User login with JWT authentication
- ✅ Update user information (firstName, lastName, phone, profilePictureUrl)
- ✅ Upload PDF resume
- ✅ Automatic resume parsing and data extraction
- ✅ Profile creation/update with:
  - Experiences
  - Education
  - Skills
- ✅ View complete profile data
- ✅ Toggle profile searchable status

## API Endpoints Used

- `POST /auth/register` - Register new user
- `POST /auth/login` - Login user
- `PATCH /users` - Update user info
- `POST /profiles` - Upload resume (multipart/form-data)
- `GET /profiles` - Get all profiles
- `GET /profiles/:id` - Get specific profile
- `PATCH /profiles/:id/is-searchable` - Toggle searchable status

## Notes

- All pages require authentication (JWT token)
- Token is stored in localStorage
- If token is missing, user is redirected to login page
- API base URL is set to `http://localhost:3000` (modify in each page if needed)
- Simple styling, no external dependencies
- Works best with modern browsers
