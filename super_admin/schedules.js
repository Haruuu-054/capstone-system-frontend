// Schedule Management JavaScript - Fixed Version with Conflict Detection
(function () {
    'use strict';

    // Configuration
    const API_BASE_URL = 'http://localhost:3000';
    const DEBOUNCE_DELAY = 300;

    // Global variables for conflict detection
    let existingSchedules = [];
    let activeSemester = null;
    let currentModalContext = null;

    // State management
    let programs = [];
    let schedules = [];
    let teachers = [];
    let currentProgramId = null;
    let currentYearLevel = null;
    let currentScheduleId = null;
    let isEditingSchedule = false;
    let searchTimeout = null;

    // DOM Elements
    let coursesContainer;
    let emptyState;
    let loadingState;
    let scheduleModal;
    let closeModal;
    let cancelBtn;
    let scheduleForm;
    let programFilter;
    let searchSchedule;
    let formMessages;
    let submitBtn;

    // Initialize the application
    async function init() {
        try {
            // Get DOM elements
            coursesContainer = document.getElementById('coursesContainer');
            emptyState = document.getElementById('emptyState');
            loadingState = document.getElementById('loadingState');
            scheduleModal = document.getElementById('scheduleModal');
            closeModal = document.getElementById('closeModal');
            cancelBtn = document.getElementById('cancelBtn');
            scheduleForm = document.getElementById('scheduleForm');
            programFilter = document.getElementById('programFilter');
            searchSchedule = document.getElementById('searchSchedule');
            formMessages = document.getElementById('formMessages');
            submitBtn = document.getElementById('submitBtn');

            if (!coursesContainer) {
                console.error('Schedule screen elements not found');
                return;
            }

            // Show loading state
            showLoading(true, 'Loading schedule data...');

            // Load active semester first
            await loadActiveSemester();

            // Load initial data
            await loadInitialData();

            setupEventListeners();
            setupKeyboardShortcuts();

            // Hide loading state
            showLoading(false);

            // Show success message
            showNotification('Schedule management loaded successfully', 'success');

        } catch (error) {
            console.error('Initialization error:', error);
            showNotification('Failed to initialize schedule management. Please refresh the page.', 'error');
            showLoading(false);
            showErrorState('Initialization failed. Please refresh the page.');
        }
    }

    // Load active semester
    async function loadActiveSemester() {
        try {
            const response = await fetch(`${API_BASE_URL}/semesters/active`);
            if (!response.ok) throw new Error('Failed to fetch active semester');

            const result = await response.json();
            activeSemester = result;
            console.log('✅ Active semester loaded:', activeSemester);
        } catch (error) {
            console.error('❌ Error loading active semester:', error);
        }
    }

    // Load existing schedules for conflict detection
    async function loadExistingSchedules(programId, yearLevel, batch) {
        if (!activeSemester || !programId || !yearLevel || !batch) {
            existingSchedules = [];
            return;
        }

        try {
            const response = await fetch(
                `${API_BASE_URL}/course/schedules/program/${programId}/year/${yearLevel}/batch/${encodeURIComponent(batch)}/semester/${activeSemester.semester_id}`,
                {
                    method: 'GET',
                    headers: { 'Content-Type': 'application/json' }
                }
            );

            if (!response.ok) {
                existingSchedules = [];
                return;
            }

            const data = await response.json();
            existingSchedules = data;
            console.log('✅ Loaded existing schedules:', existingSchedules.length);
        } catch (error) {
            console.error('❌ Error loading existing schedules:', error);
            existingSchedules = [];
        }
    }

    // Load initial data
    async function loadInitialData() {
        const errors = [];

        try {
            await loadPrograms();
        } catch (error) {
            errors.push('Programs');
            console.error('Failed to load programs:', error);
        }

        try {
            await loadTeachers();
        } catch (error) {
            errors.push('Teachers');
            console.error('Failed to load teachers:', error);
        }

        try {
            await loadSchedules();
        } catch (error) {
            errors.push('Schedules');
            console.error('Failed to load schedules:', error);
        }

        // Update teacher names now that everything is loaded
        if (teachers.length > 0 && schedules.length > 0) {
            updateScheduleTeacherNames();
        }

        // Render after all data is loaded
        renderCourses();

        if (errors.length > 0) {
            showNotification(`Warning: Failed to load ${errors.join(', ')}`, 'warning');
        }
    }

    // Enhanced loading state
    function showLoading(show, message = 'Loading...') {
        if (loadingState) {
            const loadingText = loadingState.querySelector('p');
            if (loadingText) {
                loadingText.textContent = message;
            }
            loadingState.classList.toggle('hidden', !show);
        }
        if (coursesContainer) {
            coursesContainer.classList.toggle('hidden', show);
        }
        if (emptyState) {
            emptyState.classList.toggle('hidden', true);
        }
    }

    // Show error state
    function showErrorState(message) {
        if (emptyState) {
            emptyState.innerHTML = `
                <div class="text-center py-20">
                    <div class="w-24 h-24 bg-red-100 rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-lg">
                        <i class="fas fa-exclamation-triangle text-red-500 text-4xl"></i>
                    </div>
                    <h3 class="text-2xl font-bold text-gray-700 mb-3">Something went wrong</h3>
                    <p class="text-gray-500 mb-8 text-lg">${message}</p>
                    <button onclick="location.reload()" class="btn-maroon px-6 py-3 rounded-xl">
                        <i class="fas fa-sync-alt mr-2"></i>Reload Page
                    </button>
                </div>
            `;
            emptyState.classList.remove('hidden');
            coursesContainer.classList.add('hidden');
        }
    }

    // Load programs (courses) from the correct endpoint
    async function loadPrograms() {
        try {
            const response = await fetch(`${API_BASE_URL}/api/courses`);
            if (!response.ok) throw new Error(`HTTP ${response.status}: Failed to load programs`);

            const data = await response.json();
            programs = Array.isArray(data) ? data : [];

            console.log('✓ Programs loaded:', programs.length);
            console.log('Programs data:', programs);

        } catch (error) {
            console.error('Error loading programs:', error);
            throw error;
        }
    }

    // Load schedules
    async function loadSchedules(filters = {}) {
        try {
            const url = `${API_BASE_URL}/course/schedules`;
            console.log('Fetching schedules from:', url);

            const response = await fetch(url);

            if (!response.ok) {
                if (response.status === 404) {
                    console.warn('Schedules endpoint not found');
                    schedules = [];
                    return;
                }
                throw new Error(`HTTP ${response.status}: Failed to load schedules`);
            }

            const data = await response.json();
            console.log('Raw response from API:', data);

            const scheduleMap = new Map();

            data.forEach(item => {
                const key = `${item.courseId}-${item.yearLevel}-${item.batch || ''}-${item.subject_id}-${item.startTime}-${item.endTime}-${item.room}`;

                if (!scheduleMap.has(key)) {
                    scheduleMap.set(key, {
                        schedule_id: item.id,
                        courseId: item.courseId,
                        program_id: item.courseId,
                        course_id: item.courseId,
                        yearLevel: item.yearLevel,
                        year_level: item.yearLevel,
                        batch: item.batch,
                        days: item.day ? [item.day] : [],
                        start_time: item.startTime,
                        end_time: item.endTime,
                        room: item.room,
                        teacher_id: item.teacher_id,
                        subject_id: item.subject_id,
                        subject_code: item.code,
                        subject_name: item.subject,
                        units: item.units,
                        teacher_name: 'TBA'
                    });
                } else {
                    if (item.day && !scheduleMap.get(key).days.includes(item.day)) {
                        scheduleMap.get(key).days.push(item.day);
                    }
                }
            });

            schedules = Array.from(scheduleMap.values());

            console.log('✓ Schedules loaded and transformed:', schedules.length);
            console.log('Sample schedule:', schedules[0]);

        } catch (error) {
            console.error('Error loading schedules:', error);
            schedules = [];
        }
    }

    // Load teachers from the instructors/teachers endpoint
    async function loadTeachers() {
        try {
            const response = await fetch(`${API_BASE_URL}/instructors/teachers`);
            if (response.ok) {
                const data = await response.json();
                teachers = Array.isArray(data) ? data : [];
                console.log('✓ Teachers loaded:', teachers.length);
                console.log('Teachers data:', teachers);

                if (schedules.length > 0 && teachers.length > 0) {
                    updateScheduleTeacherNames();
                }
            } else {
                console.warn('Teachers endpoint not available');
                teachers = [];
            }
        } catch (error) {
            console.warn('Error loading teachers:', error);
            teachers = [];
        }
    }

    // Update schedule teacher names using the teachers list
    function updateScheduleTeacherNames() {
        const teacherMap = new Map();
        teachers.forEach(teacher => {
            teacherMap.set(teacher.teacher_id, teacher);
        });

        schedules.forEach(schedule => {
            if (schedule.teacher_id) {
                const teacher = teacherMap.get(schedule.teacher_id);
                if (teacher) {
                    schedule.teacher_name = `${teacher.first_name || ''} ${teacher.last_name || ''}`.trim();
                } else {
                    schedule.teacher_name = 'TBA';
                }
            } else {
                schedule.teacher_name = 'TBA';
            }
        });

        console.log('✓ Teacher names updated for schedules');
    }

    // Create schedule
    async function createSchedule(scheduleData) {
        try {
            console.log('Creating schedule:', scheduleData);

            const response = await fetch(`${API_BASE_URL}/course/schedules`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(scheduleData)
            });

            if (!response.ok) {
                const error = await response.json().catch(() => ({}));
                throw new Error(error.error || error.message || 'Failed to create schedule');
            }

            const data = await response.json();
            console.log('Create response:', data);

            showNotification(data.message || 'Schedule created successfully', 'success');
            return data;

        } catch (error) {
            console.error('Error creating schedule:', error);
            throw error;
        }
    }

    // Update schedule
    async function updateSchedule(scheduleId, scheduleData) {
        try {
            console.log(`Updating schedule ${scheduleId}:`, scheduleData);

            // Transform data to match backend API format
            const apiData = {
                subjectId: scheduleData.subject_id,
                programId: scheduleData.program_id,
                yearLevel: scheduleData.year_level,
                batch: scheduleData.batch,
                startTime: scheduleData.start_time,
                endTime: scheduleData.end_time,
                room: scheduleData.room_code || scheduleData.room,
                teacherId: scheduleData.teacher_id,
                days: scheduleData.days,
                semesterId: scheduleData.semester_id
            };

            const response = await fetch(`${API_BASE_URL}/course/schedules/${scheduleId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(apiData)
            });

            if (!response.ok) {
                const error = await response.json().catch(() => ({}));
                throw new Error(error.error || error.message || 'Failed to update schedule');
            }

            const data = await response.json();
            console.log('Update response:', data);

            showNotification(data.message || 'Schedule updated successfully', 'success');
            return data;

        } catch (error) {
            console.error('Error updating schedule:', error);
            throw error;
        }
    }

    // Delete schedule API
    async function deleteScheduleAPI(scheduleId) {
        try {
            console.log(`Deleting schedule ${scheduleId}`);

            const response = await fetch(`${API_BASE_URL}/course/schedules/${scheduleId}`, {
                method: 'DELETE'
            });

            if (!response.ok) {
                const error = await response.json().catch(() => ({}));
                throw new Error(error.error || error.message || 'Failed to delete schedule');
            }

            const data = await response.json();
            console.log('Delete response:', data);

            showNotification(data.message || 'Schedule deleted successfully', 'success');

        } catch (error) {
            console.error('Error deleting schedule:', error);
            throw error;
        }
    }

    // Setup conflict detection
    function setupConflictDetection() {
        const daysSelect = document.getElementById('daysSelect');
        const startTimeInput = document.getElementById('startTime');
        const endTimeInput = document.getElementById('endTime');
        const batchInput = document.getElementById('batch');

        if (!daysSelect || !startTimeInput || !endTimeInput) return;

        // Remove old listeners
        daysSelect.removeEventListener('change', handleConflictCheck);
        startTimeInput.removeEventListener('change', handleConflictCheck);
        endTimeInput.removeEventListener('change', handleConflictCheck);
        if (batchInput) {
            batchInput.removeEventListener('input', handleBatchChange);
        }

        // Add new listeners
        daysSelect.addEventListener('change', handleConflictCheck);
        startTimeInput.addEventListener('change', handleConflictCheck);
        endTimeInput.addEventListener('change', handleConflictCheck);
        if (batchInput) {
            batchInput.addEventListener('input', handleBatchChange);
        }
    }

    async function handleBatchChange() {
        const batch = document.getElementById('batch').value.trim();
        if (batch && currentModalContext) {
            await loadExistingSchedules(
                currentModalContext.programId,
                currentModalContext.yearLevel,
                batch
            );
            handleConflictCheck();
        }
    }

    function handleConflictCheck() {
        updateSchedulePreview();
        checkTimeConflicts();
    }

    function updateSchedulePreview() {
        const daysSelect = document.getElementById('daysSelect');
        const previewContainer = document.getElementById('schedulePreview');
        const previewContent = document.getElementById('schedulePreviewContent');

        if (!daysSelect || !previewContainer || !previewContent) return;

        const selectedDays = Array.from(daysSelect.selectedOptions).map(opt => opt.value);

        if (selectedDays.length === 0 || !existingSchedules || existingSchedules.length === 0) {
            previewContainer.classList.remove('show');
            return;
        }

        const relevantSchedules = existingSchedules.filter(schedule => {
            return schedule.schedule_day_mapping?.some(dayMap =>
                selectedDays.includes(dayMap.day_of_week)
            );
        });

        if (relevantSchedules.length === 0) {
            previewContainer.classList.remove('show');
            return;
        }

        const schedulesByDay = {};
        selectedDays.forEach(day => {
            schedulesByDay[day] = [];
        });

        relevantSchedules.forEach(schedule => {
            schedule.schedule_day_mapping?.forEach(dayMap => {
                if (selectedDays.includes(dayMap.day_of_week)) {
                    schedulesByDay[dayMap.day_of_week].push({
                        subject: schedule.course_subjects?.subject_code || 'N/A',
                        start: schedule.start_time,
                        end: schedule.end_time,
                        room: schedule.room || 'N/A'
                    });
                }
            });
        });

        Object.keys(schedulesByDay).forEach(day => {
            schedulesByDay[day].sort((a, b) => a.start.localeCompare(b.start));
        });

        let html = '';
        selectedDays.forEach(day => {
            if (schedulesByDay[day].length > 0) {
                html += `
                    <div class="mb-3">
                        <div class="font-semibold text-sm text-gray-700 mb-2">${day}</div>
                        <div class="space-y-1">
                            ${schedulesByDay[day].map(sched => `
                                <div class="text-xs p-2 bg-white rounded border border-gray-200">
                                    <span class="font-semibold" style="color: #8f0000;">${sched.subject}</span>
                                    <span class="text-gray-600">• ${formatTimeDisplay(sched.start)} - ${formatTimeDisplay(sched.end)}</span>
                                    <span class="text-gray-500">• ${sched.room}</span>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                `;
            }
        });

        previewContent.innerHTML = html;
        previewContainer.classList.add('show');
    }

    function checkTimeConflicts() {
        const daysSelect = document.getElementById('daysSelect');
        const startTime = document.getElementById('startTime').value;
        const endTime = document.getElementById('endTime').value;
        const conflictWarning = document.getElementById('conflictWarning');
        const conflictList = document.getElementById('conflictList');
        const submitBtn = document.getElementById('submitBtn');

        if (!daysSelect || !conflictWarning || !conflictList) return;

        const selectedDays = Array.from(daysSelect.selectedOptions).map(opt => opt.value);

        conflictList.innerHTML = '';
        conflictWarning.classList.remove('show');

        if (selectedDays.length === 0 || !startTime || !endTime) {
            if (submitBtn) submitBtn.disabled = false;
            return;
        }

        if (!existingSchedules || existingSchedules.length === 0) {
            if (submitBtn) submitBtn.disabled = false;
            return;
        }

        const conflicts = [];

        selectedDays.forEach(day => {
            const daySchedules = existingSchedules.filter(schedule =>
                schedule.schedule_day_mapping?.some(dayMap => dayMap.day_of_week === day)
            );

            daySchedules.forEach(schedule => {
                if (hasTimeOverlap(startTime, endTime, schedule.start_time, schedule.end_time)) {
                    conflicts.push({
                        day: day,
                        subject: schedule.course_subjects?.subject_code || 'Unknown',
                        time: `${formatTimeDisplay(schedule.start_time)} - ${formatTimeDisplay(schedule.end_time)}`,
                        room: schedule.room || 'N/A'
                    });
                }
            });
        });

        if (conflicts.length > 0) {
            conflictList.innerHTML = conflicts.map(conflict => `
                <li class="conflict-item">
                    <strong>${conflict.day}</strong>: ${conflict.subject}
                    (${conflict.time} in ${conflict.room})
                </li>
            `).join('');
            conflictWarning.classList.add('show');
            if (submitBtn) submitBtn.disabled = true;
        } else {
            if (submitBtn) submitBtn.disabled = false;
        }
    }

    function hasTimeOverlap(start1, end1, start2, end2) {
        const toMinutes = (time) => {
            const [hours, minutes] = time.split(':').map(Number);
            return hours * 60 + minutes;
        };

        const s1 = toMinutes(start1);
        const e1 = toMinutes(end1);
        const s2 = toMinutes(start2);
        const e2 = toMinutes(end2);

        return (s1 < e2 && e1 > s2);
    }

    function formatTimeDisplay(time) {
        if (!time) return 'N/A';
        const [hours, minutes] = time.split(':');
        const hour = parseInt(hours);
        const ampm = hour >= 12 ? 'PM' : 'AM';
        const displayHour = hour % 12 || 12;
        return `${displayHour}:${minutes} ${ampm}`;
    }

    // Setup event listeners
    function setupEventListeners() {
        if (!scheduleForm) {
            console.error('Schedule form not found');
            return;
        }

        // Modal controls
        closeModal?.addEventListener('click', () => closeScheduleModal());
        cancelBtn?.addEventListener('click', () => closeScheduleModal());

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && scheduleModal.classList.contains('active')) {
                closeScheduleModal();
            }
        });

        scheduleModal?.addEventListener('click', (e) => {
            if (e.target === scheduleModal) {
                closeScheduleModal();
            }
        });

        scheduleForm.addEventListener('submit', handleScheduleSubmit);

        // Filters
        programFilter?.addEventListener('change', () => {
            showLoading(true, 'Filtering schedules...');
            filterSchedules();
        });

        searchSchedule?.addEventListener('input', () => {
            clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => {
                filterSchedules();
            }, DEBOUNCE_DELAY);
        });

        // Batch changes
        const batchInput = document.getElementById('batch');
        if (batchInput) {
            batchInput.addEventListener('blur', async () => {
                if (currentProgramId && currentYearLevel) {
                    showFieldLoading('subjectSelect', true);
                    await populateSubjectDropdown(currentProgramId, currentYearLevel, batchInput.value);
                    showFieldLoading('subjectSelect', false);
                }
            });
        }

        // Subject changes
        const subjectSelect = document.getElementById('subjectSelect');
        if (subjectSelect) {
            subjectSelect.addEventListener('change', async (e) => {
                if (e.target.value && currentProgramId && currentYearLevel) {
                    showFieldLoading('instructorSelect', true);
                    await populateTeacherDropdown(currentProgramId, currentYearLevel, e.target.value);
                    showFieldLoading('instructorSelect', false);
                }
            });
        }

        // Time validation
        const startTime = document.getElementById('startTime');
        const endTime = document.getElementById('endTime');

        if (startTime && endTime) {
            endTime.addEventListener('change', () => {
                validateTimeRange(startTime.value, endTime.value);
            });

            startTime.addEventListener('change', () => {
                validateTimeRange(startTime.value, endTime.value);
            });
        }
    }

    // Keyboard shortcuts
    function setupKeyboardShortcuts() {
        document.addEventListener('keydown', (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
                e.preventDefault();
                searchSchedule?.focus();
            }
        });
    }

    // Show field loading
    function showFieldLoading(fieldId, show) {
        const field = document.getElementById(fieldId);
        if (!field) return;

        if (show) {
            field.disabled = true;
            field.style.opacity = '0.6';
            field.style.cursor = 'wait';
        } else {
            field.disabled = false;
            field.style.opacity = '1';
            field.style.cursor = 'pointer';
        }
    }

    // Validate time range
    function validateTimeRange(startTime, endTime) {
        if (!startTime || !endTime) return true;

        const start = new Date(`2000-01-01T${startTime}`);
        const end = new Date(`2000-01-01T${endTime}`);

        if (end <= start) {
            showFormMessage('End time must be after start time', 'error');
            return false;
        }

        clearFormMessages();
        return true;
    }

// Render courses
    function renderCourses() {
        if (!coursesContainer || !emptyState) return;

        console.log('Rendering courses. Programs:', programs.length, 'Schedules:', schedules.length);

        if (programs.length > 0) {
            console.log('Sample program:', programs[0]);
        }
        if (schedules.length > 0) {
            console.log('Sample schedule:', schedules[0]);
        }

        if (programs.length === 0) {
            showEmptyState('No programs found', 'Please add programs to create schedules');
            return;
        }

        const schedulesByProgram = {};
        schedules.forEach(schedule => {
            const programId = schedule.courseId || schedule.program_id || schedule.programId || schedule.course_id;
            if (programId) {
                if (!schedulesByProgram[programId]) {
                    schedulesByProgram[programId] = {};
                }
                const yearLevel = schedule.yearLevel || schedule.year_level || 1;
                if (!schedulesByProgram[programId][yearLevel]) {
                    schedulesByProgram[programId][yearLevel] = [];
                }
                schedulesByProgram[programId][yearLevel].push(schedule);
            }
        });

        console.log('Schedules grouped by program:', schedulesByProgram);

        coursesContainer.innerHTML = '';

        programs.forEach(program => {
            const programId = program.program_id || program.programId || program.course_id;
            const programSchedules = schedulesByProgram[programId] || {};
            const courseCard = createCourseCard(program, programSchedules);
            coursesContainer.appendChild(courseCard);
        });

        coursesContainer.classList.remove('hidden');
        emptyState.classList.add('hidden');

        if (typeof lucide !== 'undefined') {
            lucide.createIcons();
        }

        animateCards();
    }

    // Get total schedules count for a program
    function getProgramScheduleCount(programSchedules) {
        return Object.values(programSchedules).reduce((sum, arr) => sum + arr.length, 0);
    }

    // Get total schedules count for a program
    function getProgramScheduleCount(programSchedules) {
        return Object.values(programSchedules).reduce((sum, arr) => sum + arr.length, 0);
    }

    // Animate cards
    function animateCards() {
        const cards = coursesContainer.querySelectorAll('.course-card');
        cards.forEach((card, index) => {
            card.style.opacity = '0';
            card.style.transform = 'translateY(20px)';
            setTimeout(() => {
                card.style.transition = 'all 0.5s ease';
                card.style.opacity = '1';
                card.style.transform = 'translateY(0)';
            }, index * 100);
        });
    }

    // Show empty state
    function showEmptyState(title, message) {
        if (emptyState) {
            emptyState.innerHTML = `
                <div class="text-center py-20">
                    <div class="w-24 h-24 bg-gray-100 rounded-3xl flex items-center justify-center mx-auto mb-6">
                        <i class="fas fa-calendar-x text-gray-300 text-4xl"></i>
                    </div>
                    <h3 class="text-2xl font-bold text-gray-700 mb-3">${title}</h3>
                    <p class="text-gray-500 mb-8 text-lg">${message}</p>
                </div>
            `;
            emptyState.classList.remove('hidden');
            coursesContainer.classList.add('hidden');
        }
    }

    // Create course card
    function createCourseCard(program, programSchedules) {
        const colors = ['#8f0000', '#0066cc', '#059669', '#dc2626', '#7c3aed', '#ea580c'];
        const color = colors[program.program_id % colors.length];

        const totalSchedules = Object.values(programSchedules).reduce((sum, arr) => sum + arr.length, 0);

        const courseCard = document.createElement('div');
        courseCard.className = 'course-card glass-card rounded-2xl shadow-lg p-6';

        courseCard.innerHTML = `
            <div class="course-header flex items-start justify-between">
                <div class="flex items-center flex-1">
                    <div class="course-icon" style="background: ${color}20; color: ${color}">
                        <i class="fas fa-book-open text-2xl"></i>
                    </div>
                    <div class="flex-1">
                        <h3 class="text-2xl font-bold text-gray-800 mb-1">${program.program_name || 'Unknown Program'}</h3>
                        <p class="text-gray-600 text-sm font-medium">${program.program_code || 'N/A'}</p>
                        <p class="text-xs text-gray-500 mt-1">
                            <i class="fas fa-calendar-check mr-1"></i>${totalSchedules} schedule${totalSchedules !== 1 ? 's' : ''}
                        </p>
                    </div>
                </div>
                <div class="flex items-center gap-3">
                    <span class="inline-flex items-center gap-2 px-4 py-2 bg-green-50 text-green-700 rounded-xl text-sm font-bold border border-green-200">
                        <span class="status-dot w-2 h-2 bg-green-500 rounded-full"></span>
                        Active
                    </span>
                    <button class="action-btn w-10 h-10 flex items-center justify-center bg-blue-50 text-blue-600 rounded-xl hover:bg-blue-100 transition-all expand-btn" title="Expand/Collapse">
                        <i class="fas fa-chevron-down"></i>
                    </button>
                </div>
            </div>

            <div class="course-content">
                <div class="mt-6">
                    <div class="flex gap-2 mb-6 border-b-2 border-gray-100 overflow-x-auto">
                        ${[1, 2, 3, 4].map(year => {
            const scheduleCount = programSchedules[year]?.length || 0;
            return `
                                <button class="year-tab ${year === 1 ? 'active' : ''} px-6 py-3 text-sm font-semibold rounded-t-xl whitespace-nowrap" 
                                        data-year="${year}" 
                                        data-program-id="${program.program_id}"
                                        title="${scheduleCount} schedule${scheduleCount !== 1 ? 's' : ''}">
                                    <i class="fas fa-user-graduate mr-2"></i>${year}${getOrdinalSuffix(year)} Year
                                    <span class="ml-2 px-2 py-0.5 bg-gray-100 text-gray-600 rounded-full text-xs">${scheduleCount}</span>
                                </button>
                            `;
        }).join('')}
                    </div>

                    ${[1, 2, 3, 4].map(year => `
                        <div class="year-content ${year === 1 ? 'active' : ''}" data-year="${year}" data-program-id="${program.program_id}">
                            ${renderYearSchedules(program, year, programSchedules[year] || [])}
                        </div>
                    `).join('')}
                </div>
            </div>
        `;

        const courseHeader = courseCard.querySelector('.course-header');
        const courseContent = courseCard.querySelector('.course-content');
        const expandBtn = courseCard.querySelector('.expand-btn');

        courseHeader.addEventListener('click', (e) => {
            if (!e.target.closest('button') || e.target.closest('.expand-btn')) {
                courseContent.classList.toggle('expanded');
                const icon = expandBtn?.querySelector('i');
                if (icon) {
                    icon.className = courseContent.classList.contains('expanded')
                        ? 'fas fa-chevron-up'
                        : 'fas fa-chevron-down';
                }
            }
        });

        courseCard.querySelectorAll('.year-tab').forEach(tab => {
            tab.addEventListener('click', function () {
                switchYear(parseInt(this.dataset.programId), parseInt(this.dataset.year));
            });
        });

        attachScheduleEventListeners(courseCard);

        return courseCard;
    }

    // Render year schedules
    function renderYearSchedules(program, year, yearSchedules) {
        if (yearSchedules.length === 0) {
            return `
                <div class="text-center py-8">
                    <div class="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                        <i class="fas fa-calendar-x text-gray-300 text-2xl"></i>
                    </div>
                    <p class="text-gray-500 mb-4">No schedules for ${year}${getOrdinalSuffix(year)} Year</p>
                    <button class="btn-maroon px-5 py-2.5 rounded-xl flex items-center gap-2 mx-auto add-schedule-btn" 
                            data-program-id="${program.program_id}" 
                            data-year="${year}">
                        <i class="fas fa-plus"></i>
                        Create First Schedule
                    </button>
                </div>
            `;
        }

        return `
            <div class="space-y-4">
                ${yearSchedules.map(schedule => {
            const days = Array.isArray(schedule.days) ? schedule.days : [];
            return `
                    <div class="schedule-item p-5 border-2 border-gray-100 rounded-xl hover:border-maroon transition-all">
                        <div class="flex items-start justify-between">
                            <div class="flex-1">
                                <div class="flex items-start gap-4 mb-4">
                                    <div class="w-12 h-12 bg-gradient-to-br from-[#8f0000] to-[#dd0e0e] rounded-xl flex items-center justify-center shadow-md">
                                        <i class="fas fa-book text-white"></i>
                                    </div>
                                    <div class="flex-1">
                                        <h5 class="text-lg font-bold text-gray-800 mb-1">${schedule.subject_name || 'Unknown Subject'}</h5>
                                        <p class="text-sm text-gray-600 font-medium mb-3">${schedule.subject_code || 'N/A'}${schedule.batch ? ` • Batch ${schedule.batch}` : ''}</p>
                                        <div class="flex flex-wrap gap-3">
                                            ${days.length > 0 ? `
                                            <span class="day-badge">
                                                <i class="fas fa-calendar"></i>
                                                ${days.join(', ')}
                                            </span>
                                            ` : ''}
                                            <span class="inline-flex items-center gap-2 px-3 py-1.5 bg-blue-50 text-blue-700 rounded-xl text-xs font-semibold">
                                                <i class="fas fa-clock"></i>
                                                ${formatTime(schedule.start_time)} - ${formatTime(schedule.end_time)}
                                            </span>
                                            <span class="inline-flex items-center gap-2 px-3 py-1.5 bg-green-50 text-green-700 rounded-xl text-xs font-semibold">
                                                <i class="fas fa-door-open"></i>
                                                ${schedule.room || 'TBA'}
                                            </span>
                                            <span class="inline-flex items-center gap-2 px-3 py-1.5 bg-amber-50 text-amber-700 rounded-xl text-xs font-semibold">
                                                <i class="fas fa-chalkboard-teacher"></i>
                                                ${schedule.teacher_name || 'TBA'}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <div class="flex gap-2 ml-4">
                                <button class="action-btn w-9 h-9 flex items-center justify-center bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100 transition-all edit-schedule-btn" 
                                        data-schedule-id="${schedule.schedule_id}"
                                        data-program-id="${program.program_id}"
                                        data-year="${year}"
                                        title="Edit schedule">
                                    <i class="fas fa-edit"></i>
                                </button>
                                <button class="action-btn w-9 h-9 flex items-center justify-center bg-red-50 text-red-600 rounded-lg hover:bg-red-100 transition-all delete-schedule-btn" 
                                        data-schedule-id="${schedule.schedule_id}"
                                        title="Delete schedule">
                                    <i class="fas fa-trash"></i>
                                </button>
                            </div>
                        </div>
                    </div>
                `}).join('')}
                
                <div class="text-center mt-6">
                    <button class="btn-maroon px-5 py-2.5 rounded-xl flex items-center gap-2 mx-auto add-schedule-btn" 
                            data-program-id="${program.program_id}" 
                            data-year="${year}">
                        <i class="fas fa-plus"></i>
                        Add Another Schedule
                    </button>
                </div>
            </div>
        `;
    }

    // Switch year tabs
    function switchYear(programId, year) {
        const programCards = document.querySelectorAll(`[data-program-id="${programId}"]`);

        programCards.forEach(element => {
            if (element.classList.contains('year-tab')) {
                const tabYear = parseInt(element.dataset.year);
                element.classList.toggle('active', tabYear === year);
            }
        });

        programCards.forEach(element => {
            if (element.classList.contains('year-content')) {
                const contentYear = parseInt(element.dataset.year);
                element.classList.toggle('active', contentYear === year);
            }
        });
    }

    // Attach schedule event listeners
    function attachScheduleEventListeners(container) {
        container.querySelectorAll('.add-schedule-btn').forEach(btn => {
            btn.addEventListener('click', function () {
                openScheduleModal(
                    parseInt(this.dataset.programId),
                    parseInt(this.dataset.year)
                );
            });
        });

        container.querySelectorAll('.edit-schedule-btn').forEach(btn => {
            btn.addEventListener('click', function () {
                editSchedule(parseInt(this.dataset.scheduleId));
            });
        });

        container.querySelectorAll('.delete-schedule-btn').forEach(btn => {
            btn.addEventListener('click', function () {
                deleteSchedule(parseInt(this.dataset.scheduleId));
            });
        });
    }

    // Populate subject dropdown
    async function populateSubjectDropdown(programId, yearLevel, batch = '') {
        const subjectSelect = document.getElementById('subjectSelect');
        if (!subjectSelect) return;

        try {
            const program = programs.find(p => p.program_id === programId);
            if (!program) {
                subjectSelect.innerHTML = '<option value="">Program not found</option>';
                showFormMessage('Selected program not found', 'error');
                return;
            }

            if (!program.subjects_by_year) {
                subjectSelect.innerHTML = '<option value="">No subjects available for this program</option>';
                return;
            }

            const yearSubjects = program.subjects_by_year[yearLevel] || [];

            const scheduledSubjectIds = schedules
                .filter(s =>
                    s.program_id === programId &&
                    s.year_level === yearLevel &&
                    (!batch || s.batch === batch)
                )
                .map(s => s.subject_id);

            const availableSubjects = yearSubjects.filter(
                subject => !scheduledSubjectIds.includes(subject.subject_id)
            );

            subjectSelect.innerHTML = '<option value="">Select a subject</option>';

            if (yearSubjects.length === 0) {
                const option = document.createElement('option');
                option.value = '';
                option.textContent = 'No subjects defined for this year level';
                option.disabled = true;
                subjectSelect.appendChild(option);
            } else if (availableSubjects.length === 0) {
                const option = document.createElement('option');
                option.value = '';
                option.textContent = 'All subjects are scheduled for this batch';
                option.disabled = true;
                subjectSelect.appendChild(option);
            } else {
                availableSubjects.forEach(subject => {
                    const option = document.createElement('option');
                    option.value = subject.subject_id;
                    option.textContent = `${subject.subject_code} - ${subject.subject_name} (${subject.units || 0} units)`;
                    subjectSelect.appendChild(option);
                });
            }
        } catch (error) {
            console.error('Error populating subjects:', error);
            subjectSelect.innerHTML = '<option value="">Error loading subjects</option>';
            showFormMessage('Failed to load subjects', 'error');
        }
    }

    // Populate teacher dropdown
    async function populateTeacherDropdown(programId, yearLevel, subjectId) {
        const instructorSelect = document.getElementById('instructorSelect');
        if (!instructorSelect) return;

        try {
            instructorSelect.innerHTML = '<option value="">Select Instructor (Optional)</option>';

            if (teachers && teachers.length > 0) {
                teachers.forEach(teacher => {
                    const option = document.createElement('option');
                    option.value = teacher.teacher_id;
                    const fullName = `${teacher.first_name} ${teacher.last_name}`;
                    option.textContent = fullName;
                    if (teacher.specialization) {
                        option.textContent += ` (${teacher.specialization})`;
                    }
                    instructorSelect.appendChild(option);
                });
            } else {
                const option = document.createElement('option');
                option.value = '';
                option.textContent = 'No teachers available';
                option.disabled = true;
                instructorSelect.appendChild(option);
            }
        } catch (error) {
            console.error('Error populating teachers:', error);
            instructorSelect.innerHTML = '<option value="">Error loading teachers</option>';
            showFormMessage('Failed to load teachers', 'error');
        }
    }

    // Open schedule modal
    async function openScheduleModal(programId, yearLevel) {
        const program = programs.find(p => p.program_id === programId);
        if (!program) {
            showNotification('Program not found', 'error');
            return;
        }

        scheduleForm.reset();
        clearFormMessages();

        document.getElementById('modalTitle').textContent = 'Create New Schedule';
        document.getElementById('modalSubtitle').textContent = `Add schedule for ${program.program_name} - ${yearLevel}${getOrdinalSuffix(yearLevel)} Year`;

        document.getElementById('programDisplay').value = `${program.program_code} - ${program.program_name}`;
        document.getElementById('yearLevelDisplay').value = `${yearLevel}${getOrdinalSuffix(yearLevel)} Year`;

        currentProgramId = programId;
        currentYearLevel = yearLevel;
        isEditingSchedule = false;
        currentScheduleId = null;

        // Set modal context for conflict detection
        currentModalContext = { programId, yearLevel, batch: '' };

        // Load existing schedules
        const batchInput = document.getElementById('batch');
        if (batchInput && batchInput.value) {
            await loadExistingSchedules(programId, yearLevel, batchInput.value);
        }

        populateSubjectDropdown(programId, yearLevel, '');
        
        // Setup conflict detection
        setupConflictDetection();

        scheduleModal.classList.add('active');

        setTimeout(() => {
            document.getElementById('subjectSelect')?.focus();
        }, 100);
    }

    // Close schedule modal
    function closeScheduleModal() {
        scheduleModal.classList.remove('active');
        scheduleForm.reset();
        clearFormMessages();
        currentProgramId = null;
        currentYearLevel = null;
        currentScheduleId = null;
        isEditingSchedule = false;
        currentModalContext = null;
        existingSchedules = [];
        
        // Clear conflict warnings
        const conflictWarning = document.getElementById('conflictWarning');
        const schedulePreview = document.getElementById('schedulePreview');
        if (conflictWarning) conflictWarning.classList.remove('show');
        if (schedulePreview) schedulePreview.classList.remove('show');
    }

    // Handle schedule submit
    async function handleScheduleSubmit(e) {
        e.preventDefault();

        try {
            const subjectId = document.getElementById('subjectSelect').value;
            const batch = document.getElementById('batch').value.trim();
            const daysSelect = document.getElementById('daysSelect');
            const selectedDays = Array.from(daysSelect.selectedOptions).map(opt => opt.value);
            const startTime = document.getElementById('startTime').value;
            const endTime = document.getElementById('endTime').value;
            const room = document.getElementById('room').value.trim();

            let instructorId = document.getElementById('instructorSelect').value;
            if (!instructorId || instructorId === '' || instructorId === 'null') {
                instructorId = null;
            } else {
                instructorId = parseInt(instructorId);
            }

            // Validation
            if (!subjectId) {
                showFormMessage('Please select a subject', 'error');
                return;
            }

            if (!batch) {
                showFormMessage('Please enter a batch/section', 'error');
                return;
            }

            if (selectedDays.length === 0) {
                showFormMessage('Please select at least one day', 'error');
                return;
            }

            if (!startTime || !endTime) {
                showFormMessage('Please enter start and end times', 'error');
                return;
            }

            if (!room) {
                showFormMessage('Please enter a room', 'error');
                return;
            }

            // Final conflict check (skip if editing existing schedule)
            if (!isEditingSchedule && existingSchedules && existingSchedules.length > 0) {
                const hasConflicts = selectedDays.some(day => {
                    const daySchedules = existingSchedules.filter(schedule =>
                        schedule.schedule_day_mapping?.some(dayMap => dayMap.day_of_week === day)
                    );
                    return daySchedules.some(schedule =>
                        hasTimeOverlap(startTime, endTime, schedule.start_time, schedule.end_time)
                    );
                });

                if (hasConflicts) {
                    showFormMessage('Cannot create schedule: Time conflicts detected!', 'error');
                    return;
                }
            }

            setSubmitButtonState(true, isEditingSchedule ? 'Updating schedule...' : 'Creating schedules...');

            if (isEditingSchedule) {
                // Update existing schedule
                const scheduleData = {
                    subject_id: parseInt(subjectId),
                    program_id: currentProgramId,
                    year_level: currentYearLevel,
                    batch: batch,
                    days: selectedDays,
                    start_time: startTime,
                    end_time: endTime,
                    room_code: room,
                    teacher_id: instructorId,
                    semester_id: activeSemester?.semester_id
                };

                await updateSchedule(currentScheduleId, scheduleData);
                showFormMessage('Schedule updated successfully!', 'success');

                setTimeout(() => {
                    closeScheduleModal();
                    location.reload();
                }, 1500);

            } else {
                // Create new schedules
                const schedulePromises = selectedDays.map(day => {
                    const scheduleData = {
                        subject_id: parseInt(subjectId),
                        program_id: currentProgramId,
                        year_level: currentYearLevel,
                        batch: batch,
                        day_of_week: day,
                        start_time: startTime,
                        end_time: endTime,
                        room_code: room,
                        teacher_id: instructorId,
                        semester_id: activeSemester?.semester_id
                    };

                    return createSchedule(scheduleData);
                });

                await Promise.all(schedulePromises);
                showFormMessage(`Successfully created ${selectedDays.length} schedule(s)!`, 'success');

                setTimeout(() => {
                    closeScheduleModal();
                    location.reload();
                }, 1500);
            }

        } catch (error) {
            console.error('Schedule submission error:', error);
            showFormMessage(error.message || 'Failed to save schedule', 'error');
            setSubmitButtonState(false);
        }
    }

    // Set submit button state
    function setSubmitButtonState(loading, text = null) {
        if (!submitBtn) return;

        submitBtn.disabled = loading;

        if (loading) {
            submitBtn.innerHTML = `
                <i class="fas fa-spinner fa-spin mr-2"></i>
                ${text || 'Saving...'}
            `;
        } else {
            submitBtn.innerHTML = `
                <i class="fas fa-save mr-2"></i>
                Save Schedule
            `;
        }
    }

    // Show form message
    function showFormMessage(message, type = 'error') {
        if (!formMessages) return;

        const className = type === 'error' ? 'error-message' : 'success-message';
        const icon = type === 'error' ? 'exclamation-triangle' : 'check-circle';

        formMessages.innerHTML = `
            <div class="${className} animate-fade-in">
                <i class="fas fa-${icon} mr-2"></i>
                ${message}
            </div>
        `;

        formMessages.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    // Clear form messages
    function clearFormMessages() {
        if (formMessages) {
            formMessages.innerHTML = '';
        }
    }

    // Show confirm dialog
    function showConfirmDialog(title, message) {
        return new Promise((resolve) => {
            const result = confirm(`${title}\n\n${message}`);
            resolve(result);
        });
    }

    // Edit schedule
    async function editSchedule(scheduleId) {
        try {
            showLoading(true, 'Loading schedule details...');

            const response = await fetch(`${API_BASE_URL}/course/schedules/${scheduleId}`);

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: Failed to load schedule`);
            }

            const result = await response.json();

            if (!result.success || !result.data) {
                throw new Error('Invalid response format from server');
            }

            const schedule = result.data;
            console.log('Loaded schedule for editing:', schedule);

            document.getElementById('modalTitle').textContent = 'Edit Schedule';
            document.getElementById('modalSubtitle').textContent = 'Update schedule information';

            currentProgramId = schedule.program_id;
            currentYearLevel = schedule.year_level;
            currentScheduleId = scheduleId;
            isEditingSchedule = true;

            const program = programs.find(p => p.program_id === schedule.program_id);

            if (!program) {
                throw new Error('Program not found');
            }

            document.getElementById('programDisplay').value =
                `${program.program_code} - ${program.program_name}`;
            document.getElementById('yearLevelDisplay').value =
                `${schedule.year_level}${getOrdinalSuffix(schedule.year_level)} Year`;

            document.getElementById('batch').value = schedule.batch || '';
            document.getElementById('startTime').value = schedule.start_time;
            document.getElementById('endTime').value = schedule.end_time;
            document.getElementById('room').value = schedule.room;

            await populateSubjectDropdown(
                schedule.program_id,
                schedule.year_level,
                schedule.batch || ''
            );

            const subjectSelect = document.getElementById('subjectSelect');
            let subjectExists = false;

            for (let option of subjectSelect.options) {
                if (option.value == schedule.subject_id) {
                    subjectExists = true;
                    option.selected = true;
                    break;
                }
            }

            if (!subjectExists) {
                const currentOption = document.createElement('option');
                currentOption.value = schedule.subject_id;
                currentOption.textContent = `${schedule.subject_code} - ${schedule.subject_name}`;
                currentOption.selected = true;
                subjectSelect.insertBefore(currentOption, subjectSelect.options[1]);
            }

            await populateTeacherDropdown(
                schedule.program_id,
                schedule.year_level,
                schedule.subject_id
            );

            if (schedule.teacher_id) {
                document.getElementById('instructorSelect').value = schedule.teacher_id;
            }

            const daysSelect = document.getElementById('daysSelect');
            const scheduleDays = Array.isArray(schedule.days) ? schedule.days : [];

            Array.from(daysSelect.options).forEach(option => {
                option.selected = scheduleDays.includes(option.value);
            });

            showLoading(false);
            scheduleModal.classList.add('active');

            setTimeout(() => {
                document.getElementById('batch')?.focus();
            }, 100);

        } catch (error) {
            console.error('Error loading schedule for edit:', error);
            showNotification(error.message || 'Failed to load schedule details', 'error');
            showLoading(false);
        }
    }

    // Delete schedule
    async function deleteSchedule(scheduleId) {
        const confirmed = await showConfirmDialog(
            'Delete Schedule',
            'Are you sure you want to delete this schedule? This action cannot be undone.'
        );

        if (!confirmed) return;

        try {
            showLoading(true, 'Deleting schedule...');
            await deleteScheduleAPI(scheduleId);
            await loadSchedules();
            renderCourses();
            showLoading(false);
        } catch (error) {
            showNotification(error.message || 'Failed to delete schedule', 'error');
            showLoading(false);
        }
    }

    // Filter schedules
    function filterSchedules() {
        const programId = programFilter?.value || null;
        const searchTerm = searchSchedule?.value.toLowerCase() || '';

        const filters = {};
        if (programId) filters.programId = programId;

        loadSchedules(filters);
    }

    // Enhanced notification
    function showNotification(message, type = 'info') {
        const notification = document.createElement('div');
        const icons = {
            success: 'check-circle',
            error: 'exclamation-circle',
            warning: 'exclamation-triangle',
            info: 'info-circle'
        };

        const colors = {
            success: 'bg-green-500',
            error: 'bg-red-500',
            warning: 'bg-yellow-500',
            info: 'bg-blue-500'
        };

        notification.className = `fixed top-4 right-4 px-6 py-3 rounded-lg shadow-lg z-50 ${colors[type]} text-white transform transition-all duration-300`;
        notification.style.opacity = '0';
        notification.style.transform = 'translateY(-20px)';

        notification.innerHTML = `
            <div class="flex items-center gap-2">
                <i class="fas fa-${icons[type]}"></i>
                <span>${message}</span>
                <button class="ml-2 hover:text-gray-200" onclick="this.parentElement.parentElement.remove()">
                    <i class="fas fa-times"></i>
                </button>
            </div>
        `;

        document.body.appendChild(notification);

        setTimeout(() => {
            notification.style.opacity = '1';
            notification.style.transform = 'translateY(0)';
        }, 10);

        setTimeout(() => {
            notification.style.opacity = '0';
            notification.style.transform = 'translateY(-20px)';
            setTimeout(() => notification.remove(), 300);
        }, 5000);
    }

    // Utility functions
    function formatTime(timeString) {
        if (!timeString) return '';
        const [hours, minutes] = timeString.split(':');
        const hour = parseInt(hours);
        const ampm = hour >= 12 ? 'PM' : 'AM';
        const formattedHour = hour % 12 || 12;
        return `${formattedHour}:${minutes} ${ampm}`;
    }

    function getOrdinalSuffix(num) {
        const j = num % 10;
        const k = num % 100;
        if (j === 1 && k !== 11) return 'st';
        if (j === 2 && k !== 12) return 'nd';
        if (j === 3 && k !== 13) return 'rd';
        return 'th';
    }

    // Export initialization
    window.initScheduleScreen = init;

    // Auto-initialize
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else if (document.getElementById('scheduleScreen')) {
        init();
    }
})();