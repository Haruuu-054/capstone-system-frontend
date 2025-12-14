# Student Data Fetching Guide

## Overview
This guide explains how the student dashboard automatically fetches and displays the logged-in student's data.

## How It Works

### 1. **Authentication Check**
When a student logs in and accesses the dashboard:
- The `fetch.js` script automatically runs on page load
- It checks if the student is authenticated via Supabase
- If not authenticated, redirects to login page

### 2. **Data Fetching**
Once authenticated:
```javascript
// Gets the student's email from Supabase session
const userEmail = session.user.email;

// Fetches student data from backend
const response = await fetch(
  `http://localhost:3000/user-details?email=${userEmail}`
);
```

### 3. **Data Display**
The fetched data is automatically displayed in the UI using element IDs:

```html
<!-- Student name will be displayed here -->
<p id="student_name">Loading...</p>

<!-- Student ID will be displayed here -->
<p id="student_id">---</p>
```

## Console Logging

All data is logged to the browser console for debugging:

```
🔄 Student Dashboard Loading...
🔐 Checking authentication...
✅ User authenticated: student@example.com
👤 User ID: abc123...
🔄 Fetching student data for: student@example.com
📡 Response status: 200
📊 Server response: {...}
👨‍🎓 Student Details:
  📧 Email: student@example.com
  🆔 Student ID: A24-0001
  👤 Name: John Doe
  📚 Course: BS Computer Science
  📱 Mobile: 09123456789
  🏠 Address: ...
✅ Student data loaded successfully!
```

## Available Data Fields

The following student data is automatically fetched and can be displayed:

### Basic Info
- `student_id` - Student ID (e.g., A24-0001)
- `student_name` - Full name
- `first_name` - First name
- `last_name` - Last name
- `middle_name` - Middle name
- `email` - Email address

### Academic
- `student_course` - Preferred course
- `alter_course1` - Alternative course 1
- `alter_course2` - Alternative course 2

### Contact
- `mobile_number` - Mobile number
- `student_address` - Full address

### Personal Details
- `birth_date` - Birth date
- `birth_place` - Birth place
- `age` - Age
- `gender` - Gender
- `citizenship` - Citizenship
- `civil_status` - Civil status
- `religion` - Religion
- `ethnicity` - Ethnicity

### Address Components
- `street` - Street
- `baranggay` - Barangay
- `municipality` - Municipality
- `province` - Province
- `home_address` - Home address

### Education
- `last_school_attended` - Last school attended
- `strand_taken` - Strand taken
- `school_type` - School type
- `year_graduated` - Year graduated
- `school_address` - School address

### Family
- `father_name` - Father's name
- `father_occupation` - Father's occupation
- `mother_name` - Mother's name
- `mother_occupation` - Mother's occupation
- `parent_contact_number` - Parent's contact number
- `family_income` - Family income

## How to Display Student Data in HTML

### Method 1: Using ID
```html
<p id="student_name">Loading...</p>
<p id="student_id">Loading...</p>
<p id="student_course">Loading...</p>
```

### Method 2: Using Class
```html
<p class="student-name">Loading...</p>
<p class="student-id">Loading...</p>
<p class="student-course">Loading...</p>
```

Both methods work! The script will automatically update all elements with matching IDs or classes.

## Example: Adding Student Info to a Page

```html
<!-- Student Profile Card -->
<div class="profile-card">
  <h2>Student Profile</h2>
  
  <div class="info-row">
    <label>Student ID:</label>
    <span id="student_id">Loading...</span>
  </div>
  
  <div class="info-row">
    <label>Name:</label>
    <span id="student_name">Loading...</span>
  </div>
  
  <div class="info-row">
    <label>Email:</label>
    <span id="student_email">Loading...</span>
  </div>
  
  <div class="info-row">
    <label>Course:</label>
    <span id="student_course">Loading...</span>
  </div>
  
  <div class="info-row">
    <label>Mobile:</label>
    <span id="mobile_number">Loading...</span>
  </div>
</div>
```

## Troubleshooting

### Data Not Loading?
1. Open browser console (F12)
2. Check for error messages
3. Verify you're logged in
4. Check if backend server is running on `http://localhost:3000`

### Console Shows Errors?
- **"No active session found"** → Student needs to log in
- **"HTTP error! status: 404"** → Student record not found in database
- **"Failed to fetch"** → Backend server is not running

## Testing

To test if data is loading correctly:

1. Log in as a student
2. Open browser console (F12)
3. Look for the console logs showing student data
4. Check if the UI elements are updated with actual data

## Summary

✅ **Automatic** - No manual coding needed for each page
✅ **Secure** - Uses Supabase authentication
✅ **Logged** - All data logged to console for debugging
✅ **Simple** - Just add IDs to HTML elements
✅ **Flexible** - Works with both IDs and classes

The student's data will automatically appear wherever you use the correct element IDs!
