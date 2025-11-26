document.addEventListener('DOMContentLoaded', () => {
    // --- UI ELEMENTS ---
    const heroScreen = document.querySelector('.hero-container');
    const calculatorScreen = document.querySelector('.calculator-screen');
    const startButton = document.getElementById('startButton');
    const cancelButton = document.querySelector('.cancel-button');
    const nextButton = document.getElementById('nextButton');
    const backButton = document.getElementById('backButton');
    const cardFooter = document.querySelector('.card-footer');

    // Stepper elements
    const stepperSteps = document.querySelectorAll('.stepper .step');

    // Step 1/3 Elements
    const step1 = document.getElementById('step1');
    const levelSelect = document.getElementById('levelSelect');
    const levelError = document.getElementById('levelError'); // Used for all step 1 errors
    const semesterMultiSelect = document.getElementById('semesterMultiSelect');
    const semesterDropdownMenu = document.getElementById('semesterDropdownMenu');
    const semesterCheckboxes = semesterDropdownMenu.querySelectorAll('input[type="checkbox"]');

    // Step 2/3 Elements
    const step2 = document.getElementById('step2');
    const courseInputsScrollArea = document.getElementById('courseInputsScrollArea');
    const step2Error = document.getElementById('step2Error');
    const currentSemesterTitle = document.getElementById('currentSemesterTitle');

    // Step 3/3 Elements
    const step3 = document.getElementById('step3');
    const resultsDisplay = document.getElementById('resultsDisplay');
    
    // --- CONSTANTS ---
    const GRADING_SCALE = { // Assuming a 5-point scale for CGPA calculation
        A: 5, B: 4, C: 3, D: 2, E: 1, F: 0
    };
    const MAX_COURSES = 15;
    const MAX_UNIT = 6;

    // --- GLOBAL STATE ---
    let currentStep = 1;
    let selectedLevel = null;
    let selectedSemesters = []; // e.g., [1, 2]
    
    // Data Structure: { sem_level: [{code: 'CSC 101', unit: 3, gp: 5, status: 'C'}, ...] }
    // Key will be like: "100_1" (Level_Semester) or "200_2"
    let courseData = {}; 
    let allSessionsData = []; // Accumulates data for all calculated sessions

    // --- HELPER FUNCTIONS ---
    const getOrdinal = (n) => {
        const s = ["th", "st", "nd", "rd"];
        const v = n % 100;
        return s[(v - 20) % 10] || s[v] || s[0];
    };
    
    // Function to update Stepper UI
    const updateStepper = () => {
        stepperSteps.forEach((step, index) => {
            if (index < currentStep) {
                step.classList.add('active');
            } else {
                step.classList.remove('active');
            }
            // Update the connecting lines
            const line = step.nextElementSibling;
            if (line && index < currentStep - 1) {
                line.classList.add('active');
            } else if (line) {
                line.classList.remove('active');
            }
        });
    };

    // --- SCREEN TRANSITION LOGIC ---
    const showCalculator = () => {
        heroScreen.classList.add('blurred');
        document.querySelector('.content-center').classList.add('hidden');
        document.querySelector('.scrolling-banner').classList.add('hidden');
        calculatorScreen.classList.remove('hidden');
        goToStep(1); 
    };

    const showHero = () => {
        heroScreen.classList.remove('blurred');
        document.querySelector('.content-center').classList.remove('hidden');
        document.querySelector('.scrolling-banner').classList.remove('hidden');
        calculatorScreen.classList.add('hidden');
        // Reset state on cancel
        currentStep = 1;
        selectedLevel = null;
        selectedSemesters = [];
        courseData = {};
        allSessionsData = [];
        levelSelect.value = '';
        updateSemesterDisplay();
        validateStep1(); 
    };
    
    // --- CORE NAVIGATION ---
    const goToStep = (stepNumber) => {
        currentStep = stepNumber;
        
        // Hide all steps
        step1.classList.add('hidden');
        step2.classList.add('hidden');
        step3.classList.add('hidden');

        // Show target step
        if (stepNumber === 1) {
            step1.classList.remove('hidden');
            backButton.classList.add('hidden');
            cardFooter.classList.remove('justify-space-between')
            validateStep1();
        } else if (stepNumber === 2) {
            step2.classList.remove('hidden');
            backButton.classList.remove('hidden');
            cardFooter.classList.remove('justify-space-between')
            setupStep2(); // Set up course entry form
        } else if (stepNumber === 3) {
            step3.classList.remove('hidden');
            backButton.classList.remove('hidden');
            calculateAndRenderResults(); // Perform calculation
        }
        
        updateStepper();
    };


    // --- STEP 1/3 LOGIC (Level & Semester Setup) ---
    
    const toggleSemesterDropdown = (e) => {
        // Prevent closing if clicking inside the dropdown menu itself
        if (e && semesterDropdownMenu.contains(e.target)) return;
        
        // If the click originated from the display box, toggle it
        if (e && e.target.id === 'semesterMultiSelect') {
            semesterDropdownMenu.classList.toggle('hidden');
        } 
        // If the dropdown is open and the click is anywhere else, close it
        else if (!semesterDropdownMenu.classList.contains('hidden') && e && e.target.closest('#semesterDropdownMenu') === null) {
             semesterDropdownMenu.classList.add('hidden');
        }
    };
    
    const updateSemesterDisplay = () => {
        selectedSemesters = [];
        let displayText = 'Select Semester(s)';
        
        semesterCheckboxes.forEach(checkbox => {
            if (checkbox.checked) {
                selectedSemesters.push(parseInt(checkbox.dataset.semId));
            }
        });

        if (selectedSemesters.length === 1) {
            displayText = `${selectedSemesters[0]}${getOrdinal(selectedSemesters[0])} Semester`;
        } else if (selectedSemesters.length === 2) {
            displayText = '1st & 2nd Semester';
        }
        
        semesterMultiSelect.textContent = displayText;
        validateStep1();
    };

    const validateStep1 = () => {
        selectedLevel = levelSelect.value;
        const isValid = selectedLevel !== '' && selectedSemesters.length > 0;
        
        if (isValid) {
            levelError.textContent = '';
        } else if (selectedLevel === '') {
            levelError.textContent = 'Please select your Academic Level.';
        } else if (selectedSemesters.length === 0) {
            levelError.textContent = 'Please select at least one semester.';
        } else {
            levelError.textContent = '';
        }
        
        nextButton.disabled = !isValid;
    };
    
    // --- STEP 2/3 LOGIC (Course Data Entry) ---

    const setupStep2 = () => {
        // If courseData is empty, initialize it for the selected session
        if (Object.keys(courseData).length === 0) {
            initializeCourseDataStructure();
        }
        renderCourseInputs();
        validateStep2();
    };

    const initializeCourseDataStructure = () => {
        // Clear previous data if not adding to a previous session
        courseData = {};

        selectedSemesters.forEach(semNum => {
            const key = `${selectedLevel}_${semNum}`;
            // Default to 8 courses per semester for initial setup
            const courseCount = 8; 
            
            courseData[key] = [];
            for (let i = 0; i < courseCount; i++) {
                courseData[key].push({
                    code: '', unit: '', status: '', gp: '', isValid: false
                });
            }
        });
    };

    const renderCourseInputs = () => {
        const scrollArea = courseInputsScrollArea;
        scrollArea.innerHTML = '';
        
        const keys = Object.keys(courseData).sort();
        
        keys.forEach(key => {
            const [level, semNum] = key.split('_');
            const courses = courseData[key];
            
            const semesterBlock = document.createElement('div');
            semesterBlock.className = 'semester-block';
            
            const title = document.createElement('div');
            title.className = 'semester-title';
            title.textContent = `${level} Level, ${semNum}${getOrdinal(parseInt(semNum))} Semester (${courses.length} Courses)`;
            semesterBlock.appendChild(title);
            
            courses.forEach((course, index) => {
                const row = createCourseRow(key, index, course);
                semesterBlock.appendChild(row);
            });
            
            scrollArea.appendChild(semesterBlock);
        });
        
        attachStep2Handlers();
    };

    const createCourseRow = (key, courseIndex, course) => {
        const row = document.createElement('div');
        row.className = 'course-input-row';
        row.dataset.key = key;
        row.dataset.index = courseIndex;
        
        const statusOptions = [
            { value: 'C', text: 'C' }, // Completed (Counts for GPA)
            { value: 'R', text: 'R' }, // Retake/Carryover (Does not count initially)
            { value: 'E', text: 'E' }  // Exempted (Does not count)
        ];

        // Course Code Input (Text)
        row.innerHTML += `<input type="text" value="${course.code || ''}" 
            placeholder="CSC 101" maxlength="7" data-field="code" class="course-code-input" />`;
            
        // Unit Input (1-6)
        row.innerHTML += `<input type="number" value="${course.unit || ''}" 
            placeholder="1-${MAX_UNIT}" min="1" max="${MAX_UNIT}" data-field="unit" />`;
            
        // Status Select (C, E, R)
        let statusHtml = `<select data-field="status"><option value="">-</option>`;
        statusOptions.forEach(opt => {
            const selected = course.status === opt.value ? 'selected' : '';
            statusHtml += `<option value="${opt.value}" ${selected}>${opt.text}</option>`;
        });
        statusHtml += `</select>`;
        row.innerHTML += statusHtml;
            
        // GP Input (0-5)
        row.innerHTML += `<input type="number" value="${course.gp || ''}" 
            placeholder="0-5" min="0" max="5" data-field="gp" />`;
        
        return row;
    };
    
    const attachStep2Handlers = () => {
        const inputs = courseInputsScrollArea.querySelectorAll('input, select');
        
        inputs.forEach(input => {
            function handleStep2Input(e) {
                saveAndValidateField(e.target);
            }

            if (input.tagName === 'SELECT') {
                input.addEventListener('change', handleStep2Input);
            } else {
                input.addEventListener('input', handleStep2Input); 
                input.addEventListener('blur', handleStep2Input);
            }
            
            // Initial validation to set styles and button state
            saveAndValidateField(input, true); 
        });
    };

    const saveAndValidateField = (element, initialLoad = false) => {
        const rowElement = element.closest('.course-input-row');
        if (!rowElement) return;

        const key = rowElement.dataset.key;
        const index = rowElement.dataset.index;
        const field = element.dataset.field;
        const value = element.value.trim();
        let isValid = true;
        
        // 1. Basic Saving & Type Conversion
        if (field === 'code') {
            courseData[key][index].code = value.toUpperCase();
            element.value = value.toUpperCase();
        } else if (field === 'status') {
            courseData[key][index].status = value || null;
        } else {
            // For unit and gp (numeric fields)
            const numValue = (value === '' || isNaN(parseFloat(value))) ? '' : parseFloat(value);
            courseData[key][index][field] = numValue;
        }

        // 2. Validation Logic
        const course = courseData[key][index];
        const isCourseFilled = course.code !== '' || course.unit !== '' || course.status !== '' || course.gp !== '';
        
        if (isCourseFilled) {
            // Check Code (Optional: Only if field is not empty)
            if (field === 'code' && course.code !== '') {
                const codeRegex = /^[A-Z]{3}\s[0-9]{3}$/; // e.g., CSC 101
                isValid = codeRegex.test(course.code);
            } 
            // Check Unit
            else if (field === 'unit' && course.unit !== '') {
                isValid = course.unit >= 1 && course.unit <= MAX_UNIT;
            } 
            // Check GP
            else if (field === 'gp' && course.gp !== '') {
                isValid = course.gp >= 0 && course.gp <= 5;
            }
            // Check Status
            else if (field === 'status' && course.status === '') {
                isValid = false;
            }
        }
        
        // 3. Update UI feedback
        // Only show invalid/valid border if the user has started filling this course row
        if (isCourseFilled || !initialLoad) {
            element.classList.toggle('input-invalid', !isValid && value !== '');
            element.classList.toggle('input-valid', isValid && value !== '');
        } else {
            element.classList.remove('input-invalid', 'input-valid');
        }

        // 4. Run Global Check
        validateStep2();
    };

    const validateStep2 = () => {
        let allCoursesValid = true;
        let incompleteCount = 0;
        
        step2Error.textContent = ''; 

        for (const key in courseData) {
            courseData[key].forEach(course => {
                // A course row is considered "active" (must be validated) if ANY field is filled
                const isActive = course.code !== '' || course.unit !== '' || course.status !== '' || course.gp !== '';

                if (isActive) {
                    const isComplete = course.code !== '' && course.unit !== '' && course.status !== '' && course.gp !== '';
                    
                    if (!isComplete) {
                        allCoursesValid = false;
                        incompleteCount++;
                        return; // Move to the next course if incomplete
                    }
                    
                    // Re-validate internal data structure for correctness
                    const isUnitValid = course.unit >= 1 && course.unit <= MAX_UNIT;
                    const isGpValid = course.gp >= 0 && course.gp <= 5;
                    const isCodeValid = /^[A-Z]{3}\s[0-9]{3}$/.test(course.code);
                    
                    if (!isUnitValid || !isGpValid || !isCodeValid) {
                        allCoursesValid = false;
                    }
                }
            });
        }
        
        nextButton.disabled = !allCoursesValid;
        
        if (!allCoursesValid) {
            step2Error.textContent = `Please ensure all active course fields are filled correctly.`;
        }
        
        return allCoursesValid;
    };
    
    // --- STEP 3/3 LOGIC (Calculation & Results) ---

    const calculateAndRenderResults = () => {
        let totalQualityPoints = 0;
        let totalUnits = 0;
        const sessionGPAs = {};
        
        // Group and calculate GPA for each session (100_1, 100_2, etc.)
        for (const key in courseData) {
            const courses = courseData[key];
            let sessionQP = 0;
            let sessionUnits = 0;
            
            courses.forEach(course => {
                // Only courses marked 'C' (Completed) count towards GPA/CGPA
                if (course.status === 'C') {
                    const unit = parseFloat(course.unit);
                    const gp = parseFloat(course.gp);
                    
                    if (!isNaN(unit) && !isNaN(gp)) {
                        const qualityPoint = unit * gp;
                        sessionQP += qualityPoint;
                        sessionUnits += unit;
                    }
                }
            });
            
            const sessionGPA = sessionUnits > 0 ? (sessionQP / sessionUnits) : 0;
            sessionGPAs[key] = { gpa: sessionGPA.toFixed(2), units: sessionUnits, qp: sessionQP };
            
            // Add to cumulative totals
            totalQualityPoints += sessionQP;
            totalUnits += sessionUnits;
        }

        const cumulativeCGPA = totalUnits > 0 ? (totalQualityPoints / totalUnits) : 0;

        // Determine Classification
        let classification = "To be determined...";
        const cgpa = parseFloat(cumulativeCGPA.toFixed(2));

        if (cgpa >= 4.5) {
            classification = "First Class Honours";
        } else if (cgpa >= 3.5) {
            classification = "Second Class Honours (Upper Division)";
        } else if (cgpa >= 2.4) {
            classification = "Second Class Honours (Lower Division)";
        } else if (cgpa >= 1.5) {
            classification = "Third Class Honours";
        } else if (cgpa >= 1.0) {
            classification = "Pass";
        } else {
            classification = "Failing";
        }

        // Render Results
        let detailHtml = Object.keys(sessionGPAs).map(key => {
            const [level, semNum] = key.split('_');
            const session = sessionGPAs[key];
            return `
                <p><strong>${level} Level, ${semNum}${getOrdinal(parseInt(semNum))} Semester GPA:</strong> 
                ${session.gpa} (Total Units: ${session.units})</p>
            `;
        }).join('');


        resultsDisplay.innerHTML = `
            <h3>Accumulated CGPA for ${selectedLevel} Level</h3>
            <div class="cgpa-value">${cgpa.toFixed(2)}</div>
            <div class="classification">${classification}</div>
            <hr style="margin: 15px 0;">
            <div class="gpa-breakdown">
                ${detailHtml}
                <p><strong>Cumulative Units Calculated:</strong> ${totalUnits}</p>
            </div>
        `;
        
        // Prepare for the next potential step (Print/Save)
        nextButton.textContent = 'Save & Print';
        nextButton.disabled = false;
        backButton.textContent = 'Recalculate';
    };


    // --- EVENT LISTENERS ---
    
    // Global Event Handlers
    startButton.addEventListener('click', showCalculator);
    cancelButton.addEventListener('click', showHero);
    
    // Close custom semester dropdown if clicking outside
    document.addEventListener('click', (e) => {
        if (!semesterMultiSelect.contains(e.target) && !semesterDropdownMenu.contains(e.target)) {
            semesterDropdownMenu.classList.add('hidden');
        }
    });

    // Step 1 Listeners
    levelSelect.addEventListener('change', validateStep1);
    
    // Toggle dropdown menu visibility
    semesterMultiSelect.addEventListener('click', toggleSemesterDropdown);
    
    // Handle checkbox changes inside the custom dropdown
    semesterCheckboxes.forEach(checkbox => {
        checkbox.addEventListener('change', updateSemesterDisplay);
    });


    // Back Button Handler
    backButton.addEventListener('click', () => {
        // Step 3 -> Step 2
        if (currentStep === 3) {
            goToStep(2);
            nextButton.textContent = 'Next';
            backButton.textContent = 'Back';
        } 
        // Step 2 -> Step 1
        else if (currentStep === 2) {
            goToStep(1);
        }
    });

    // Global Next Button Handler 
    nextButton.addEventListener('click', () => {
        // Step 1 -> Step 2
        if (currentStep === 1 && !nextButton.disabled) {
            goToStep(2);
        } 
        // Step 2 -> Step 3
        else if (currentStep === 2 && !nextButton.disabled) {
            goToStep(3);
        } 
        // Step 3 -> Final Action (Print/Save)
        else if (currentStep === 3 && !nextButton.disabled) {
            console.log("Final Action: Print/Save Logic goes here.");
            // Example: window.print();
        }
    });

    // Initial setup
    goToStep(1); 
});