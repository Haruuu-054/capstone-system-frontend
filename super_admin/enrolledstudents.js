// Student Management System - Dynamic Semester Version
window.studentMgmt = {
    // Configuration
    config: {
        apiBaseUrl: 'https://eucpaynroll-2.onrender.com',
        semesterId: null, // Will be fetched dynamically
        activeSemester: null, // Store active semester info
        departmentColors: {
            CCST: { primary: 'red', icon: 'fa-laptop-code' },
            CNAHS: { primary: 'blue', icon: 'fa-heartbeat' },
            CTELA: { primary: 'yellow', icon: 'fa-chalkboard-teacher' },
            CITHM: { primary: 'green', icon: 'fa-hotel' },
            CBA: { primary: 'yellow', icon: 'fa-briefcase' }
        },
        courseColors: ['red', 'blue', 'yellow', 'green', 'yellow']
    },

    // Department structure - matches your database
    departments: {
        CCST: {
            name: "College of Computer Science and Technology",
            fullName: "College of Computer Science and Technology",
            courses: [
                { code: "BSCS", name: "Bachelor of Science in Computer Science" },
                { code: "COE", name: "Bachelor of Science in Computer Engineering" },
                { code: "ASc", name: "Associate in Computer Science" },
            ],
        },
        CNAHS: {
            name: "College of Nursing and Allied Health Sciences",
            fullName: "College of Nursing and Allied Health Sciences",
            courses: [
                { code: "BSN", name: "Bachelor of Science in Nursing" },
                { code: "BA-PSY", name: "Bachelor of Arts in Psychology" },
            ],
        },
        CTELA: {
            name: "College of Teacher Education and Liberal Arts",
            fullName: "College of Teacher Education and Liberal Arts",
            courses: [
                { code: "BEED", name: "Bachelor of Elementary Education" },
                { code: "BSEE", name: "Bachelor of Secondary Education, Major in English" },
                { code: "BSES", name: "Bachelor of Secondary Education, Major in Science" },
                { code: "BSEM", name: "Bachelor of Secondary Education, Major in Mathematics" },
                { code: "BSEF", name: "Bachelor of Secondary Education, Major in Filipino" },
                { code: "BSEd-SS", name: "Bachelor of Secondary Education Major in Social Studies" },
            ],
        },
        CITHM: {
            name: "College of International Tourism and Hospitality Management",
            fullName: "College of International Tourism and Hospitality Management",
            courses: [
                { code: "HM", name: "Bachelor of Science in Hospitality Management" },
                { code: "TM", name: "Bachelor of Science in Tourism Management" },
            ],
        },
        CBA: {
            name: "College of Business Administration",
            fullName: "College of Business Administration",
            courses: [
                { code: "BSA", name: "Bachelor of Science in Accountancy" },
                { code: "BSAD-HRDM", name: "Bachelor of Science in Business Administration, Major in Human Resource Development Management" },
                { code: "BSAD-FM", name: "Bachelor of Science in Business Administration, Major in Financial Management" },
                { code: "BSAD-MM", name: "Bachelor of Science in Business Administration, Major in Marketing Management" },
            ],
        },
    },

    // State management
    state: {
        currentDepartment: null,
        currentCourse: null,
        currentYear: null,
        allStudents: [],
        filteredStudents: [],
        isLoading: false,
        departmentStats: {},
        courseStats: {},
        cachedBackendData: null
    },

    // =========================================================================
    // API INTEGRATION FUNCTIONS
    // =========================================================================

    /**
     * Fetch active semester from backend
     */
    async fetchActiveSemester() {
        try {
            const response = await fetch(`${this.config.apiBaseUrl}/api/semesters/active`);

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const payload = await response.json();

            if (payload && payload.success && payload.data) {
                this.config.activeSemester = payload.data;
                this.config.semesterId = payload.data.semester_id;
                console.log('Active semester loaded:', this.config.activeSemester);
                return this.config.activeSemester;
            } else {
                console.warn('Invalid response format from active semester API');
                return null;
            }
        } catch (error) {
            console.error("Error fetching active semester:", error);
            // Fallback to a default semester if API fails
            console.warn("Using fallback semester ID: 5");
            this.config.semesterId = 5;
            return null;
        }
    },

    /**
     * Fetch all enrolled students from backend (with caching)
     */
    async fetchAllEnrolledStudents(forceRefresh = false) {
        // Ensure we have a semester ID
        if (!this.config.semesterId) {
            await this.fetchActiveSemester();
        }

        if (!forceRefresh && this.state.cachedBackendData) {
            return this.state.cachedBackendData;
        }

        try {
            const response = await fetch(
                `${this.config.apiBaseUrl}/api/enrolled-students?semesterId=${this.config.semesterId}`
            );

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const payload = await response.json();

            if (!payload || !payload.success || !payload.data) {
                console.warn('Invalid response format from backend');
                return {};
            }

            this.state.cachedBackendData = payload.data;
            console.log('Backend data structure:', payload.data);
            console.log('Loaded data for semester ID:', this.config.semesterId);
            return payload.data;
        } catch (error) {
            console.error("Error fetching enrolled students:", error);
            throw error;
        }
    },

    /**
     * Refresh data for new semester
     */
    async refreshForNewSemester() {
        console.log('Refreshing data for new semester...');
        this.state.cachedBackendData = null;
        await this.fetchActiveSemester();
        await this.fetchAllEnrolledStudents(true);

        // Refresh current view
        if (this.state.currentYear) {
            await this.showStudents(this.state.currentYear);
        } else if (this.state.currentCourse) {
            await this.showYearLevels();
        } else if (this.state.currentDepartment) {
            this.showCourses(this.state.currentDepartment);
        } else {
            await this.showDepartments();
        }
    },

    /**
     * Normalize strings for comparison
     */
    normalizeString(str) {
        if (!str) return '';
        return str.toString().trim().toLowerCase().replace(/[^a-z0-9]/g, '');
    },

    /**
     * Find matching key in object using multiple strategies
     * Backend keys are: Department Names (full), Program Codes, Year Numbers
     */
    findMatchingKey(keys, targetCode, targetName, keyType = 'general') {
        if (!Array.isArray(keys) || keys.length === 0) return null;

        const normalizedCode = this.normalizeString(targetCode);
        const normalizedName = this.normalizeString(targetName);

        console.log('Finding key for:', { targetCode, targetName, keyType, availableKeys: keys });

        // For department keys - backend uses full department names
        if (keyType === 'department') {
            // Try exact name match first (backend uses full names)
            let match = keys.find(k => this.normalizeString(k) === normalizedName);
            if (match) {
                console.log('Department match found (exact name):', match);
                return match;
            }

            // Try partial name matching
            match = keys.find(k => {
                const normalized = this.normalizeString(k);
                return normalized.includes(normalizedName) || normalizedName.includes(normalized);
            });
            if (match) {
                console.log('Department match found (partial name):', match);
                return match;
            }
        }

        // For program/course keys - backend uses program codes (e.g., "BSCS", "BSN")
        if (keyType === 'course') {
            // Try exact code match first
            let match = keys.find(k => this.normalizeString(k) === normalizedCode);
            if (match) {
                console.log('Course match found (exact code):', match);
                return match;
            }

            // Try case-insensitive code match
            match = keys.find(k => k.toUpperCase() === targetCode.toUpperCase());
            if (match) {
                console.log('Course match found (case-insensitive):', match);
                return match;
            }
        }

        // Fallback: General matching
        // Strategy 1: Exact match (normalized)
        let match = keys.find(k => this.normalizeString(k) === normalizedCode);
        if (match) {
            console.log('Match found (exact code):', match);
            return match;
        }

        match = keys.find(k => this.normalizeString(k) === normalizedName);
        if (match) {
            console.log('Match found (exact name):', match);
            return match;
        }

        // Strategy 2: Contains match
        match = keys.find(k => {
            const normalized = this.normalizeString(k);
            return normalized.includes(normalizedCode) || normalizedCode.includes(normalized);
        });
        if (match) {
            console.log('Match found (contains code):', match);
            return match;
        }

        console.log('No match found');
        return null;
    },

    /**
     * Find year level key - backend uses numeric keys (1, 2, 3, 4)
     */
    findYearKey(keys, yearLevel) {
        if (!Array.isArray(keys) || keys.length === 0) return null;

        // Extract the numeric part from year level string
        const digit = String(yearLevel).match(/\d+/)?.[0];

        console.log('Finding year key for:', { yearLevel, digit, availableKeys: keys });

        if (!digit) {
            console.log('No digit found in year level');
            return null;
        }

        // Backend stores year levels as numbers, so convert and find exact match
        const numericYear = parseInt(digit, 10);

        // Try to find the numeric key
        let match = keys.find(k => {
            const keyNum = parseInt(k, 10);
            return !isNaN(keyNum) && keyNum === numericYear;
        });

        if (match) {
            console.log('Year match found:', match);
            return match;
        }

        console.log('No year match found');
        return null;
    },

    /**
     * Get students for specific department, course, and year
     */
    async getStudentsForPath(departmentCode, courseCode, yearLevel) {
        const data = await this.fetchAllEnrolledStudents();

        console.log('Getting students for:', { departmentCode, courseCode, yearLevel });
        console.log('Available departments in backend:', Object.keys(data));

        const dept = this.departments[departmentCode];
        if (!dept) {
            console.error('Department not found:', departmentCode);
            return [];
        }

        const course = dept.courses.find(c => c.code === courseCode);
        if (!course) {
            console.error('Course not found:', courseCode);
            return [];
        }

        // Find department in backend data (backend uses full department names)
        const deptKeys = Object.keys(data);
        const deptKey = this.findMatchingKey(deptKeys, departmentCode, dept.fullName, 'department');

        if (!deptKey) {
            console.warn('Department not found in backend data:', departmentCode, dept.fullName);
            console.warn('Available department keys:', deptKeys);
            return [];
        }

        const deptData = data[deptKey];
        console.log('Department data found:', deptKey, 'Programs:', Object.keys(deptData));

        // Find course in department data (backend uses program codes)
        const courseKeys = Object.keys(deptData);
        const courseKey = this.findMatchingKey(courseKeys, courseCode, course.name, 'course');

        if (!courseKey) {
            console.warn('Course not found in backend data:', courseCode);
            console.warn('Available course keys:', courseKeys);
            return [];
        }

        const courseData = deptData[courseKey];
        console.log('Course data found:', courseKey, 'Year levels:', Object.keys(courseData));

        // Extract numeric year from year level string (e.g., "1st Year" → 1)
        const yearDigit = String(yearLevel).match(/\d+/)?.[0];
        const numericYear = yearDigit ? parseInt(yearDigit, 10) : null;

        if (!numericYear) {
            console.warn('Could not extract numeric year from:', yearLevel);
            return [];
        }

        // Find year level in course data (backend uses numeric keys)
        const yearKeys = Object.keys(courseData);
        const yearKey = yearKeys.find(k => parseInt(k, 10) === numericYear);

        if (!yearKey) {
            console.warn('Year level not found in backend data:', numericYear);
            console.warn('Available year keys:', yearKeys);
            return [];
        }

        const students = courseData[yearKey];
        console.log('Students found for year', yearKey, ':', students?.length || 0);

        if (!Array.isArray(students)) {
            console.warn('Invalid student data format');
            return [];
        }

        return students;
    },

    /**
     * Calculate department statistics
     */
    async calculateDepartmentStats() {
        try {
            const data = await this.fetchAllEnrolledStudents();
            const stats = {};

            Object.keys(this.departments).forEach(deptCode => {
                const dept = this.departments[deptCode];
                const deptKeys = Object.keys(data);
                const deptKey = this.findMatchingKey(deptKeys, deptCode, dept.fullName, 'department');

                let totalStudents = 0;
                let programCount = 0;

                if (deptKey && data[deptKey]) {
                    const deptData = data[deptKey];
                    programCount = Object.keys(deptData).length;

                    Object.values(deptData).forEach(courseData => {
                        Object.values(courseData).forEach(yearData => {
                            if (Array.isArray(yearData)) {
                                totalStudents += yearData.length;
                            }
                        });
                    });
                }

                stats[deptCode] = {
                    students: totalStudents,
                    programs: programCount
                };
            });

            this.state.departmentStats = stats;
            return stats;
        } catch (error) {
            console.error("Error calculating department stats:", error);
            return {
                CCST: { students: 0, programs: 0 },
                CNAHS: { students: 0, programs: 0 },
                CTELA: { students: 0, programs: 0 },
                CITHM: { students: 0, programs: 0 },
                CBA: { students: 0, programs: 0 }
            };
        }
    },

    /**
     * Fetch students by department, course, and year
     */
    async fetchStudentsFromBackend(departmentCode, courseCode, yearLevel) {
        try {
            const students = await this.getStudentsForPath(departmentCode, courseCode, yearLevel);

            return students.map(s => ({
                id: s.student_id,
                name: `${s.first_name || ''} ${s.last_name || ''}`.trim(),
                email: s.email || 'N/A',
                department: departmentCode,
                course: courseCode,
                yearLevel: yearLevel,
                status: s.enrollment_status || "Pending",
                semesterInfo: {
                    semesterId: s.semester_id,
                    semesterName: s.semester_name,
                    schoolYear: s.school_year
                },
                rawData: s
            }));

        } catch (error) {
            console.error("Error fetching students:", error);
            return [];
        }
    },

    /**
     * Fetch year level counts for a specific course
     */
    async fetchYearLevelCountsFromBackend(departmentCode, courseCode) {
        try {
            const data = await this.fetchAllEnrolledStudents();

            const dept = this.departments[departmentCode];
            if (!dept) return { firstYear: 0, secondYear: 0, thirdYear: 0, fourthYear: 0 };

            const course = dept.courses.find(c => c.code === courseCode);
            if (!course) return { firstYear: 0, secondYear: 0, thirdYear: 0, fourthYear: 0 };

            // Find department in backend data (using full name)
            const deptKeys = Object.keys(data);
            const deptKey = this.findMatchingKey(deptKeys, departmentCode, dept.fullName, 'department');

            if (!deptKey) {
                console.warn('Department not found for year counts:', departmentCode);
                return { firstYear: 0, secondYear: 0, thirdYear: 0, fourthYear: 0 };
            }

            const deptData = data[deptKey];

            // Find course in department data (using program code)
            const courseKeys = Object.keys(deptData);
            const courseKey = this.findMatchingKey(courseKeys, courseCode, course.name, 'course');

            if (!courseKey) {
                console.warn('Course not found for year counts:', courseCode);
                return { firstYear: 0, secondYear: 0, thirdYear: 0, fourthYear: 0 };
            }

            const courseData = deptData[courseKey];

            const counts = {
                firstYear: 0,
                secondYear: 0,
                thirdYear: 0,
                fourthYear: 0
            };

            // Backend uses numeric keys (1, 2, 3, 4)
            if (courseData['1'] && Array.isArray(courseData['1'])) {
                counts.firstYear = courseData['1'].length;
            }
            if (courseData['2'] && Array.isArray(courseData['2'])) {
                counts.secondYear = courseData['2'].length;
            }
            if (courseData['3'] && Array.isArray(courseData['3'])) {
                counts.thirdYear = courseData['3'].length;
            }
            if (courseData['4'] && Array.isArray(courseData['4'])) {
                counts.fourthYear = courseData['4'].length;
            }

            // Also try as numbers in case they're not strings
            if (courseData[1] && Array.isArray(courseData[1])) {
                counts.firstYear = courseData[1].length;
            }
            if (courseData[2] && Array.isArray(courseData[2])) {
                counts.secondYear = courseData[2].length;
            }
            if (courseData[3] && Array.isArray(courseData[3])) {
                counts.thirdYear = courseData[3].length;
            }
            if (courseData[4] && Array.isArray(courseData[4])) {
                counts.fourthYear = courseData[4].length;
            }

            console.log('Year level counts for', courseCode, ':', counts);
            return counts;
        } catch (error) {
            console.error('Error fetching year level counts:', error);
            return { firstYear: 0, secondYear: 0, thirdYear: 0, fourthYear: 0 };
        }
    },

    /**
     * Fetch top performing students
     */
    async fetchTopStudentsFromBackend() {
        try {
            // TODO: Replace with actual API endpoint when available
            return [
                { name: "Maria Dela Cruz", department: "CCST", course: "Computer Science", gpa: 1.20 },
                { name: "Juan Santos", department: "CNAHS", course: "Nursing", gpa: 1.25 },
                { name: "Ana Reyes", department: "CTELA", course: "Elementary Education", gpa: 1.30 },
                { name: "Luis Garcia", department: "CITHM", course: "Tourism Management", gpa: 1.35 },
                { name: "Sofia Martinez", department: "CCST", course: "Computer Engineering", gpa: 1.40 }
            ];
        } catch (error) {
            console.error("Error fetching top students:", error);
            return [];
        }
    },

    // =========================================================================
    // RENDERING FUNCTIONS
    // =========================================================================

    /**
     * Render semester info badge
     */
    renderSemesterInfo() {
        const breadcrumb = document.getElementById('breadcrumb');
        if (!breadcrumb || !this.config.activeSemester) return;

        // Check if semester info already exists
        let semesterBadge = document.getElementById('semesterInfoBadge');
        if (!semesterBadge) {
            semesterBadge = document.createElement('div');
            semesterBadge.id = 'semesterInfoBadge';
            semesterBadge.className = 'ml-auto flex items-center gap-2';
            breadcrumb.querySelector('.flex').appendChild(semesterBadge);
        }

        semesterBadge.innerHTML = `
            <div class="flex items-center gap-2 bg-gradient-to-r from-[#8f0000] to-[#6b0000] text-white px-4 py-2 rounded-lg shadow-md">
                <i class="fas fa-calendar-alt"></i>
                <div class="text-xs font-semibold">
                    <div>${this.config.activeSemester.semester_name}</div>
                    <div class="text-[10px] opacity-90">${this.config.activeSemester.school_year}</div>
                </div>
                <button onclick="studentMgmt.refreshForNewSemester()" class="ml-2 hover:bg-white/20 rounded p-1 transition-colors" title="Refresh data">
                    <i class="fas fa-sync-alt text-xs"></i>
                </button>
            </div>
        `;
    },

    /**
     * Render department cards dynamically
     */
    async renderDepartments() {
        const grid = document.getElementById('departmentGrid');
        if (!grid) return;

        grid.innerHTML = '<div class="col-span-full text-center py-8"><div class="loading-spinner"></div><p class="mt-2 text-gray-600">Loading departments...</p></div>';

        try {
            const stats = await this.calculateDepartmentStats();
            grid.innerHTML = '';

            Object.entries(this.departments).forEach(([code, dept], index) => {
                const colorConfig = this.config.departmentColors[code] || { primary: 'gray', icon: 'fa-building' };
                const deptStats = stats[code] || { students: 0, programs: 0 };

                const card = document.createElement('div');
                card.className = `bg-white rounded-xl shadow-lg hover:shadow-xl transition-all cursor-pointer p-6 border-t-4 border-${colorConfig.primary}-500`;
                card.onclick = () => this.showCourses(code);

                card.innerHTML = `
                    <div class="flex items-center justify-between mb-4">
                        <div class="bg-${colorConfig.primary}-100 p-3 rounded-lg">
                            <i class="fas ${colorConfig.icon} text-3xl text-${colorConfig.primary}-500"></i>
                        </div>
                        <span class="text-2xl font-bold text-gray-300">${index + 1}</span>
                    </div>
                    <h3 class="text-xl font-bold text-gray-800 mb-2">${code}</h3>
                    <p class="text-sm text-gray-600 mb-4">${dept.name}</p>
                    <div class="flex justify-between items-center text-xs text-gray-500">
                        <span><i class="fas fa-book mr-1"></i>${deptStats.programs} Programs</span>
                        <span><i class="fas fa-users mr-1"></i>${deptStats.students} Students</span>
                    </div>
                `;

                grid.appendChild(card);
            });

            // Render semester info in breadcrumb
            this.renderSemesterInfo();
        } catch (error) {
            console.error("Error rendering departments:", error);
            grid.innerHTML = '<div class="col-span-full text-center py-8 text-red-600"><i class="fas fa-exclamation-triangle text-2xl mb-2"></i><p>Failed to load departments</p></div>';
        }
    },

    /**
     * Render course cards dynamically
     */
    renderCourses(departmentCode) {
        const courseList = document.getElementById("courseList");
        if (!courseList) return;

        const dept = this.departments[departmentCode];
        if (!dept) return;

        courseList.innerHTML = '';

        dept.courses.forEach((course, index) => {
            const color = this.config.courseColors[index % this.config.courseColors.length];

            const card = document.createElement('div');
            card.className = `bg-white rounded-xl shadow-lg hover:shadow-xl transition-all cursor-pointer p-6 border-l-4 border-${color}-500`;
            card.onclick = () => this.showYearLevels(course.code, course.name);

            card.innerHTML = `
                <div class="flex justify-between items-start mb-4">
                    <h3 class="text-lg font-bold text-gray-800">${course.name}</h3>
                    <span class="bg-${color}-100 text-${color}-700 px-3 py-1 rounded-full text-xs font-semibold">${course.code}</span>
                </div>
                <div class="flex items-center text-gray-600 text-sm">
                    <i class="fas fa-users mr-2"></i>
                    <span id="course-${course.code}-count">Loading...</span>
                </div>
                <div class="mt-4 pt-4 border-t border-gray-100">
                    <span class="text-xs text-gray-500">Click to view year levels</span>
                </div>
            `;

            courseList.appendChild(card);

            // Fetch student count for this specific course
            this.fetchYearLevelCountsFromBackend(departmentCode, course.code).then(counts => {
                const total = counts.firstYear + counts.secondYear + counts.thirdYear + counts.fourthYear;
                const countElement = document.getElementById(`course-${course.code}-count`);
                if (countElement) {
                    countElement.textContent = `${total} Total Students`;
                }
            }).catch(error => {
                console.error(`Error loading count for ${course.code}:`, error);
                const countElement = document.getElementById(`course-${course.code}-count`);
                if (countElement) {
                    countElement.textContent = '0 Total Students';
                }
            });
        });
    },

    /**
     * Render top students table
     */
    async renderTopStudents(students) {
        const tbody = document.getElementById('topStudentsBody');
        if (!tbody) return;

        if (!students || students.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="5" class="px-6 py-8 text-center text-gray-500">
                        <i class="fas fa-inbox text-4xl mb-2"></i>
                        <p>No top students data available</p>
                    </td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = students.map((student, index) => {
            const rankBadge = index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : '';

            return `
                <tr class="hover:bg-gray-50 transition-colors">
                    <td class="px-6 py-4 font-bold text-lg">${rankBadge} ${index + 1}</td>
                    <td class="px-6 py-4 font-semibold">${student.name}</td>
                    <td class="px-6 py-4">${student.department}</td>
                    <td class="px-6 py-4">${student.course}</td>
                    <td class="px-6 py-4 text-right font-bold text-green-600">${student.gpa}</td>
                </tr>
            `;
        }).join('');
    },

    /**
     * Render student table
     */
    renderStudentTable() {
        const tbody = document.getElementById("studentTableBody");
        if (!tbody) return;

        if (this.state.filteredStudents.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="5" class="px-6 py-8 text-center text-gray-500">
                        <i class="fas fa-inbox text-4xl mb-2"></i>
                        <p>No students found</p>
                    </td>
                </tr>
            `;
            document.getElementById("paginationInfo").textContent = "Showing 0 students";
            return;
        }

        tbody.innerHTML = '';

        this.state.filteredStudents.forEach((student) => {
            const statusColors = {
                Enrolled: "bg-blue-100 text-blue-700",
                Validated: "bg-green-100 text-green-700",
                Pending: "bg-yellow-100 text-yellow-700",
            };

            const row = document.createElement('tr');
            row.className = 'hover:bg-gray-50 transition-colors';
            row.innerHTML = `
                <td class="px-6 py-4 font-medium text-gray-800">${student.id}</td>
                <td class="px-6 py-4">${student.name}</td>
                <td class="px-6 py-4 text-gray-600">${student.email}</td>
                <td class="px-6 py-4">
                    <span class="px-2 py-1 rounded text-xs font-semibold ${statusColors[student.status] || "bg-gray-100 text-gray-700"
                }">${student.status}</span>
                </td>
                <td class="px-6 py-4 text-right">
                    <button class="px-3 py-1 bg-[#8f0000] text-white rounded-lg hover:bg-red-800 text-xs transition-colors">
                        <i class="fas fa-eye mr-1"></i>View Details
                    </button>
                </td>
            `;

            const btn = row.querySelector('button');
            btn.onclick = () => this.viewStudent(student);

            tbody.appendChild(row);
        });

        document.getElementById("paginationInfo").textContent = `Showing ${this.state.filteredStudents.length
            } student${this.state.filteredStudents.length !== 1 ? "s" : ""}`;
    },

    // =========================================================================
    // NAVIGATION FUNCTIONS
    // =========================================================================

    showDepartments() {
        this.hideAllViews();
        document.getElementById("departmentView").classList.remove("hidden");
        document.getElementById("breadcrumbTrail").innerHTML = "";
        document.getElementById("topPerformingStudents").classList.remove("hidden");

        this.state.currentDepartment = null;
        this.state.currentCourse = null;
        this.state.currentYear = null;

        this.renderDepartments();
    },

    showCourses(deptCode) {
        this.state.currentDepartment = deptCode;
        const dept = this.departments[deptCode];

        this.hideAllViews();
        document.getElementById("courseView").classList.remove("hidden");
        document.getElementById("topPerformingStudents").classList.add("hidden");

        document.getElementById("courseSubtitle").textContent = dept.name;
        document.getElementById("breadcrumbTrail").innerHTML =
            ` <i class="fas fa-chevron-right mx-2"></i> <span class="font-semibold">${deptCode}</span>`;

        this.renderCourses(deptCode);
        this.renderSemesterInfo();
    },

    async showYearLevels(courseCode, courseName) {
        if (courseCode) {
            this.state.currentCourse = courseCode;
        }

        this.hideAllViews();
        document.getElementById("yearView").classList.remove("hidden");
        document.getElementById("topPerformingStudents").classList.add("hidden");

        const course = this.departments[this.state.currentDepartment].courses.find(
            c => c.code === this.state.currentCourse
        );
        const displayName = courseName || course.name;

        document.getElementById("yearSubtitle").textContent =
            `${this.departments[this.state.currentDepartment].name} - ${displayName}`;

        document.getElementById("breadcrumbTrail").innerHTML =
            ` <i class="fas fa-chevron-right mx-2"></i> ${this.state.currentDepartment} 
              <i class="fas fa-chevron-right mx-2"></i> <span class="font-semibold">${displayName}</span>`;

        this.showLoadingInYearView();
        this.renderSemesterInfo();

        try {
            const yearCounts = await this.fetchYearLevelCountsFromBackend(
                this.state.currentDepartment,
                this.state.currentCourse
            );

            console.log('Year counts for', this.state.currentCourse, ':', yearCounts);

            document.getElementById("year1Count").textContent = yearCounts.firstYear || 0;
            document.getElementById("year2Count").textContent = yearCounts.secondYear || 0;
            document.getElementById("year3Count").textContent = yearCounts.thirdYear || 0;
            document.getElementById("year4Count").textContent = yearCounts.fourthYear || 0;
        } catch (error) {
            console.error("Error fetching year level counts:", error);
            this.showErrorInYearView("Failed to load year level data");
        }
    },

    async showStudents(year) {
        this.state.currentYear = year;

        this.hideAllViews();
        document.getElementById("studentView").classList.remove("hidden");
        document.getElementById("topPerformingStudents").classList.add("hidden");

        const courseName = this.departments[this.state.currentDepartment]
            .courses.find(c => c.code === this.state.currentCourse).name;

        document.getElementById("studentSubtitle").textContent =
            `${this.state.currentDepartment} - ${courseName} - ${year}`;

        document.getElementById("breadcrumbTrail").innerHTML =
            ` <i class="fas fa-chevron-right mx-2"></i> ${this.state.currentDepartment} 
              <i class="fas fa-chevron-right mx-2"></i> ${courseName} 
              <i class="fas fa-chevron-right mx-2"></i> <span class="font-semibold">${year}</span>`;

        this.showLoadingInStudentTable();
        this.renderSemesterInfo();

        try {
            console.log('Fetching students for:', {
                dept: this.state.currentDepartment,
                course: this.state.currentCourse,
                year: year,
                semesterId: this.config.semesterId
            });

            this.state.allStudents = await this.fetchStudentsFromBackend(
                this.state.currentDepartment,
                this.state.currentCourse,
                year
            );

            console.log('Students fetched:', this.state.allStudents.length);

            this.state.filteredStudents = [...this.state.allStudents];
            this.renderStudentTable();
        } catch (error) {
            console.error("Error fetching students:", error);
            this.showErrorInStudentTable("Failed to load students. Please try again.");
        }
    },

    // =========================================================================
    // UI HELPER FUNCTIONS
    // =========================================================================

    hideAllViews() {
        document.querySelectorAll(".view-container").forEach(view => {
            view.classList.add("hidden");
        });
    },

    showLoadingInYearView() {
        document.getElementById("year1Count").textContent = "...";
        document.getElementById("year2Count").textContent = "...";
        document.getElementById("year3Count").textContent = "...";
        document.getElementById("year4Count").textContent = "...";
    },

    showErrorInYearView(message) {
        document.getElementById("year1Count").textContent = "?";
        document.getElementById("year2Count").textContent = "?";
        document.getElementById("year3Count").textContent = "?";
        document.getElementById("year4Count").textContent = "?";
    },

    showLoadingInStudentTable() {
        const tbody = document.getElementById('studentTableBody');
        if (tbody) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="5" class="px-6 py-8 text-center text-gray-500">
                        <div class="loading-spinner mb-2"></div>
                        <p>Loading students...</p>
                    </td>
                </tr>
            `;
        }
    },

    showErrorInStudentTable(message) {
        const tbody = document.getElementById('studentTableBody');
        if (tbody) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="5" class="px-6 py-8 text-center text-red-500">
                        <i class="fas fa-exclamation-triangle text-2xl mb-2"></i>
                        <p>${message}</p>
                    </td>
                </tr>
            `;
        }
    },

    filterStudents() {
        const searchTerm = document.getElementById("searchInput").value.toLowerCase();
        this.state.filteredStudents = this.state.allStudents.filter(
            student =>
                student.name.toLowerCase().includes(searchTerm) ||
                String(student.id || '').toLowerCase().includes(searchTerm) ||
                student.email.toLowerCase().includes(searchTerm)
        );
        this.renderStudentTable();
    },

    viewStudent(student) {
        const modal = document.getElementById("studentModal");
        const content = document.getElementById("studentModalContent");

        const initials = student.name
            .split(" ")
            .map(n => n[0])
            .join("")
            .toUpperCase();

        content.innerHTML = `
        <div class="space-y-6">
            <div class="flex items-center space-x-4">
                <div class="bg-[#8f0000] text-white w-20 h-20 rounded-full flex items-center justify-center text-2xl font-bold">
                    ${initials}
                </div>
                <div>
                    <h4 class="text-xl font-bold text-gray-800">${student.name}</h4>
                    <p class="text-gray-600">${student.id}</p>
                </div>
            </div>
            
            <div class="grid grid-cols-2 gap-4">
                <div>
                    <p class="text-sm text-gray-500 mb-1">Department</p>
                    <p class="font-semibold text-gray-800">${student.department}</p>
                </div>
                <div>
                    <p class="text-sm text-gray-500 mb-1">Course</p>
                    <p class="font-semibold text-gray-800">${student.course}</p>
                </div>
                <div>
                    <p class="text-sm text-gray-500 mb-1">Year Level</p>
                    <p class="font-semibold text-gray-800">${student.yearLevel}</p>
                </div>
                <div>
                    <p class="text-sm text-gray-500 mb-1">Status</p>
                    <p class="font-semibold text-gray-800">${student.status}</p>
                </div>
                <div class="col-span-2">
                    <p class="text-sm text-gray-500 mb-1">Email</p>
                    <p class="font-semibold text-gray-800">${student.email}</p>
                </div>
                ${student.semesterInfo ? `
                <div class="col-span-2 bg-blue-50 p-3 rounded-lg">
                    <p class="text-sm text-gray-500 mb-1">Semester Information</p>
                    <p class="font-semibold text-gray-800">${student.semesterInfo.semesterName}</p>
                    <p class="text-xs text-gray-600">${student.semesterInfo.schoolYear}</p>
                </div>
                ` : ''}
                ${student.gpa ? `
                <div class="col-span-2">
                    <p class="text-sm text-gray-500 mb-1">GPA</p>
                    <p class="font-semibold text-gray-800">${student.gpa}</p>
                </div>
                ` : ''}
            </div>
            
            <div class="flex gap-3 pt-4 border-t">
                <button onclick="studentMgmt.viewRegistrationForm('${student.id}')" class="flex-1 bg-green-500 hover:bg-green-600 text-white py-2 rounded-lg transition-colors">
                    View Registration Form
                </button>
                <button onclick="studentMgmt.viewStudentBalance('${student.id}')" class="flex-1 bg-red-500 hover:bg-red-600 text-white py-2 rounded-lg transition-colors">
                    View Student Balance
                </button>
            </div>
        </div>
    `;

        modal.classList.remove("hidden");
    },

    viewRegistrationForm(studentId) {
        window.open(`registration-form.html?student_id=${studentId}`, '_blank');
    },

    viewStudentBalance(studentId) {
        window.open(`student-balance.html?student_id=${studentId}`, '_blank');
    },

    closeModal(event) {
        if (!event || event.target === event.currentTarget) {
            document.getElementById("studentModal").classList.add("hidden");
        }
    },

    // =========================================================================
    // ACTION FUNCTIONS
    // =========================================================================

    validateStudent(studentId) {
        console.log('Validating student:', studentId);
        alert(`Validate student ${studentId} - API call to be implemented`);
    },

    rejectStudent(studentId) {
        console.log('Rejecting student:', studentId);
        alert(`Reject student ${studentId} - API call to be implemented`);
    },

    editStudent(studentId) {
        console.log('Editing student:', studentId);
        alert(`Edit student ${studentId} - Feature to be implemented`);
    },

    exportStudents() {
        console.log('Exporting students');
        const csv = this.convertToCSV(this.state.filteredStudents);
        this.downloadCSV(csv, `students_${this.config.activeSemester?.semester_name || 'export'}.csv`);
    },

    convertToCSV(students) {
        const headers = ['Student ID', 'Name', 'Email', 'Department', 'Course', 'Year Level', 'Status', 'Semester', 'School Year'];
        const rows = students.map(s => [
            s.id,
            s.name,
            s.email,
            s.department,
            s.course,
            s.yearLevel,
            s.status,
            s.semesterInfo?.semesterName || '',
            s.semesterInfo?.schoolYear || ''
        ]);

        return [headers, ...rows].map(row => row.join(',')).join('\n');
    },

    downloadCSV(csv, filename) {
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
    },

    // =========================================================================
    // INITIALIZATION
    // =========================================================================

    async init() {
        console.log("Student Management System initialized");

        try {
            // Fetch active semester first
            await this.fetchActiveSemester();
            console.log('Active semester:', this.config.activeSemester);

            // Show departments
            this.showDepartments();

            // Load top performing students
            try {
                const topStudents = await this.fetchTopStudentsFromBackend();
                await this.renderTopStudents(topStudents);
            } catch (error) {
                console.error("Error loading top students:", error);
            }
        } catch (error) {
            console.error("Error initializing student management:", error);
            // Still show the UI even if there's an error
            this.showDepartments();
        }
    }
};

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', function () {
    studentMgmt.init();
});