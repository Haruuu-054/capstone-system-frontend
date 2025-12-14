// Wait for page to load
window.onload = function() {
    
    // Fetch enrolled count
    fetch('https://eucpaynroll-2.onrender.com/enrolled')
        .then(res => res.json())
        .then(data => {
            document.getElementById('totalEnrolled').textContent = data.count;
        })
        .catch(err => {
            console.error(err);
            document.getElementById('totalEnrolled').textContent = 'Error';
        });

    // Fetch pending count
    fetch('https://eucpaynroll-2.onrender.com/pending')
        .then(res => res.json())
        .then(data => {
            document.getElementById('pendingEnrollments').textContent = data.count;
        })
        .catch(err => console.error(err));

    // Fetch students list
    fetch('https://eucpaynroll-2.onrender.com/enrollment-status')
        .then(res => res.json())
        .then(response => {
            const students = response.data;
            renderTable(students);
            setupFilters(students);
        })
        .catch(err => console.error(err));

    let allStudents = [];
    
    // Render table
    function renderTable(students) {
        const tbody = document.getElementById('studentTable');
        tbody.innerHTML = '';

        students.forEach(student => {
            tbody.innerHTML += `
                <tr class="hover:bg-gray-50">
                    <td class="px-6 py-4 text-sm font-medium text-gray-900">${student.student_id}</td>
                    <td class="px-6 py-4 text-sm font-medium text-gray-900">${student.full_name}</td>
                    <td class="px-6 py-4 text-sm text-gray-600">${student.enrolled_program}</td>
                    <td class="px-6 py-4 text-sm text-gray-600">${student.tuition_scheme_name}</td>
                    <td class="px-6 py-4">
                        <span class="px-3 py-1 text-xs rounded-full ${student.enrollment_status === 'Pending' ? 'bg-amber-100 text-amber-800' : 'accent-bg text-white'}">
                            ${student.enrollment_status}
                        </span>
                    </td>
                    <td class="px-6 py-4 text-sm text-gray-600">${new Date(student.date_of_enrollment).toLocaleDateString()}</td>
                </tr>
            `;
        });

        document.getElementById('showingCount').textContent = students.length;
        document.getElementById('totalCount').textContent = students.length;
    }

    // Setup filters
    function setupFilters(students) {
        allStudents = students;

        // Search filter
        document.getElementById('searchInput').addEventListener('input', function() {
            filterStudents();
        });

        // Program filter
        document.getElementById('programFilter').addEventListener('change', function() {
            filterStudents();
        });
    }

    // Filter students
    function filterStudents() {
        const searchTerm = document.getElementById('searchInput').value.toLowerCase();
        const programFilter = document.getElementById('programFilter').value;

        const filtered = allStudents.filter(student => {
            const matchesSearch = student.student_id.toLowerCase().includes(searchTerm) || 
                                 student.enrolled_program.toLowerCase().includes(searchTerm);
            const matchesProgram = !programFilter || student.enrolled_program.includes(programFilter);
            return matchesSearch && matchesProgram;
        });

        renderTable(filtered);
    }
};