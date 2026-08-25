// Sample issues data
let issues = [
    {
        id: 1,
        title: "Large Pothole on Main Street",
        category: "pothole",
        description: "There's a significant pothole near the intersection of Main Street and Oak Avenue. It's causing damage to vehicles and is a safety hazard.",
        location: "Main Street, near Oak Avenue",
        status: "pending",
        supportCount: 23,
        date: "2024-01-15"
    },
    {
        id: 2,
        title: "Garbage Accumulation in Park",
        category: "garbage",
        description: "Trash bins are overflowing and garbage is scattered around the park area. Needs immediate attention.",
        location: "City Park, Central Area",
        status: "in-progress",
        supportCount: 45,
        date: "2024-01-12"
    },
    {
        id: 3,
        title: "Water Leak on Elm Street",
        category: "water",
        description: "Continuous water leak from a broken pipe. Water is pooling on the sidewalk and creating a slippery surface.",
        location: "Elm Street, Block 5",
        status: "resolved",
        supportCount: 18,
        date: "2024-01-10"
    },
    {
        id: 4,
        title: "Broken Streetlight",
        category: "streetlight",
        description: "Streetlight has been out for over a week. The area is very dark at night, making it unsafe for pedestrians.",
        location: "Maple Drive, between 2nd and 3rd Street",
        status: "pending",
        supportCount: 31,
        date: "2024-01-14"
    },
    {
        id: 5,
        title: "Damaged Sidewalk",
        category: "safety",
        description: "Large crack in the sidewalk that could cause trips and falls, especially for elderly residents.",
        location: "Pine Avenue, near Community Center",
        status: "in-progress",
        supportCount: 27,
        date: "2024-01-13"
    },
    {
        id: 6,
        title: "Overflowing Drain",
        category: "other",
        description: "Storm drain is blocked and overflowing during rain, causing water to pool on the road.",
        location: "Cedar Lane, intersection with Park Road",
        status: "pending",
        supportCount: 19,
        date: "2024-01-16"
    }
];

// Load issues from localStorage if available
try {
    const storedIssues = localStorage.getItem('issues');
    if (storedIssues) {
        issues = JSON.parse(storedIssues);
    }
} catch (e) {
    console.error('Error loading issues from localStorage:', e);
    issues = []; // Reset to empty array if there's an error
}

// Webcam variables
let webcamStream = null;
let capturedImageData = null;
let currentIssueSearch = '';
let supabaseClient = null;

function initializeSupabase() {
    const config = window.QUICKFIX_SUPABASE_CONFIG;
    if (!config || !config.url || !config.anonKey || !window.supabase) {
        return false;
    }

    supabaseClient = window.supabase.createClient(config.url, config.anonKey);
    return true;
}

// User management
let currentUser = null;

function saveIssues() {
    try {
        localStorage.setItem('issues', JSON.stringify(issues));
        return true;
    } catch (error) {
        console.error('Error saving issues to localStorage:', error);
        showNotification('Your change could not be saved in this browser.');
        return false;
    }
}

function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}

// Initialize the app
document.addEventListener('DOMContentLoaded', function() {
    initializeSupabase();
    checkAuthStatus();
    initializeNavigation();
    initializeForm();
    initializeFilters();
    initializeWebcam();
    initializeEmergency();
    initializeAuth();
    renderIssues();
    loadIssuesFromSupabase();
});

async function loadIssuesFromSupabase() {
    if (!supabaseClient) {
        return;
    }

    const { data, error } = await supabaseClient
        .from('issues')
        .select('*, issue_votes(count)')
        .order('created_at', { ascending: false });

    if (error) {
        console.error('Error loading issues from Supabase:', error);
        showNotification('Cloud issues could not be loaded. Showing local data.');
        return;
    }

    issues = data.map(issue => ({
        ...issue,
        photo: issue.photo_url || null,
        date: issue.created_at ? issue.created_at.split('T')[0] : issue.date,
        supportCount: issue.issue_votes && issue.issue_votes[0] ? issue.issue_votes[0].count : 0
    }));
    renderIssues();
}

// Navigation functionality
function initializeNavigation() {
    const navLinks = document.querySelectorAll('.nav-link');
    const mobileToggle = document.querySelector('.mobile-menu-toggle');
    const navMenu = document.querySelector('.nav-menu');

    // Smooth scrolling
    navLinks.forEach(link => {
        link.addEventListener('click', function(e) {
            e.preventDefault();
            const targetId = this.getAttribute('href');
            
            // Special handling for profile link
            if (targetId === '#profile') {
                if (currentUser) {
                    showProfile();
                } else {
                    showNotification('Please login to view your profile.');
                    document.getElementById('loginModal').classList.add('active');
                }
                navMenu.classList.remove('active');
                return;
            }
            
            const targetSection = document.querySelector(targetId);
            if (targetSection) {
                targetSection.scrollIntoView({ behavior: 'smooth' });
                // Update active nav link
                navLinks.forEach(l => l.classList.remove('active'));
                this.classList.add('active');
                // Close mobile menu
                navMenu.classList.remove('active');
            }
        });
    });

    // Mobile menu toggle
    if (mobileToggle) {
        mobileToggle.addEventListener('click', function() {
            navMenu.classList.toggle('active');
        });
    }

    // Close mobile menu when clicking outside
    document.addEventListener('click', function(e) {
        if (!navMenu.contains(e.target) && !mobileToggle.contains(e.target)) {
            navMenu.classList.remove('active');
        }
    });
}

// Webcam functionality
function initializeWebcam() {
    const openCameraBtn = document.getElementById('openCameraBtn');
    const uploadFileBtn = document.getElementById('uploadFileBtn');
    const photoInput = document.getElementById('photo');
    const webcamContainer = document.getElementById('webcamContainer');
    const webcamVideo = document.getElementById('webcamVideo');
    const webcamCanvas = document.getElementById('webcamCanvas');
    const captureBtn = document.getElementById('captureBtn');
    const cancelWebcamBtn = document.getElementById('cancelWebcamBtn');
    const imagePreview = document.getElementById('imagePreview');
    const previewImage = document.getElementById('previewImage');
    const removeImageBtn = document.getElementById('removeImageBtn');

    if (!openCameraBtn || !uploadFileBtn || !photoInput || !webcamContainer || 
        !webcamVideo || !webcamCanvas || !captureBtn || !cancelWebcamBtn || 
        !imagePreview || !previewImage || !removeImageBtn) {
        console.warn('Some webcam elements not found, webcam functionality may be limited');
        return;
    }

    // Open webcam
    openCameraBtn.addEventListener('click', async function() {
        try {
            // Hide upload button and show webcam
            uploadFileBtn.style.display = 'none';
            openCameraBtn.style.display = 'none';
            webcamContainer.style.display = 'block';
            
            // Request webcam access
            webcamStream = await navigator.mediaDevices.getUserMedia({ 
                video: { 
                    facingMode: 'environment', // Use back camera on mobile if available
                    width: { ideal: 1280 },
                    height: { ideal: 720 }
                } 
            });
            
            webcamVideo.srcObject = webcamStream;
            webcamVideo.play();
        } catch (error) {
            console.error('Error accessing webcam:', error);
            showNotification('Unable to access webcam. Please check permissions or use file upload instead.');
            closeWebcam();
        }
    });

    // Capture photo
    captureBtn.addEventListener('click', function() {
        const context = webcamCanvas.getContext('2d');
        webcamCanvas.width = webcamVideo.videoWidth;
        webcamCanvas.height = webcamVideo.videoHeight;
        context.drawImage(webcamVideo, 0, 0);
        
        // Convert canvas to blob
        webcamCanvas.toBlob(function(blob) {
            capturedImageData = blob;
            const imageUrl = URL.createObjectURL(blob);
            previewImage.src = imageUrl;
            imagePreview.style.display = 'block';
            
            // Close webcam
            closeWebcam();
        }, 'image/jpeg', 0.9);
    });

    // Cancel webcam
    cancelWebcamBtn.addEventListener('click', function() {
        closeWebcam();
    });

    // Upload file button
    uploadFileBtn.addEventListener('click', function() {
        photoInput.click();
    });

    // Handle file input change
    photoInput.addEventListener('change', function(e) {
        const file = e.target.files[0];
        if (file) {
            if (file.type.startsWith('image/')) {
                capturedImageData = file;
                const reader = new FileReader();
                reader.onload = function(event) {
                    previewImage.src = event.target.result;
                    imagePreview.style.display = 'block';
                };
                reader.readAsDataURL(file);
            } else {
                showNotification('Please select an image file.');
                photoInput.value = '';
            }
        }
    });

    // Remove image
    removeImageBtn.addEventListener('click', function() {
        capturedImageData = null;
        previewImage.src = '';
        imagePreview.style.display = 'none';
        photoInput.value = '';
        uploadFileBtn.style.display = 'inline-block';
        openCameraBtn.style.display = 'inline-block';
    });

    function closeWebcam() {
        if (webcamStream) {
            webcamStream.getTracks().forEach(track => track.stop());
            webcamStream = null;
        }
        webcamVideo.srcObject = null;
        webcamContainer.style.display = 'none';
        uploadFileBtn.style.display = 'inline-block';
        openCameraBtn.style.display = 'inline-block';
    }
}

// Form handling
function initializeForm() {
    const form = document.getElementById('issueForm');
    
    form.addEventListener('submit', async function(e) {
        e.preventDefault();

        let photo = null;
        if (capturedImageData) {
            try {
                photo = await readFileAsDataUrl(capturedImageData);
            } catch (error) {
                console.error('Error reading selected image:', error);
                showNotification('The selected image could not be attached.');
                return;
            }
        }

        if (supabaseClient) {
            if (!currentUser || !currentUser.id) {
                showNotification('Please login before submitting a cloud report.');
                return;
            }

            let photoUrl = null;
            if (capturedImageData) {
                const photoPath = `${currentUser.id}/${crypto.randomUUID()}.jpg`;
                const upload = await supabaseClient.storage.from('issue-photos').upload(photoPath, capturedImageData, {
                    contentType: capturedImageData.type || 'image/jpeg'
                });
                if (upload.error) {
                    console.error('Error uploading Supabase photo:', upload.error);
                    showNotification('The report photo could not be uploaded.');
                    return;
                }
                photoUrl = supabaseClient.storage.from('issue-photos').getPublicUrl(photoPath).data.publicUrl;
            }

            const { error } = await supabaseClient.from('issues').insert({
                title: document.getElementById('issueTitle').value,
                category: document.getElementById('category').value,
                description: document.getElementById('description').value,
                location: document.getElementById('location').value,
                photo_url: photoUrl,
                created_by: currentUser.id
            });

            if (error) {
                console.error('Error creating Supabase issue:', error);
                showNotification('The report could not be submitted to the cloud.');
                return;
            }

            form.reset();
            capturedImageData = null;
            document.getElementById('imagePreview').style.display = 'none';
            document.getElementById('previewImage').src = '';
            await loadIssuesFromSupabase();
            showNotification('Issue reported successfully!');
            document.getElementById('issues').scrollIntoView({ behavior: 'smooth', block: 'start' });
            return;
        }
        
        const formData = {
            id: issues.reduce((highestId, issue) => Math.max(highestId, Number(issue.id) || 0), 0) + 1,
            title: document.getElementById('issueTitle').value,
            category: document.getElementById('category').value,
            description: document.getElementById('description').value,
            location: document.getElementById('location').value,
            status: 'pending',
            supportCount: 0,
            date: new Date().toISOString().split('T')[0],
            photo,
            userId: currentUser ? currentUser.id : null,
            userName: currentUser ? currentUser.name : 'Anonymous'
        };

        // Add new issue
        issues.unshift(formData);
        
        // Save to localStorage
        saveIssues();
        
        // Render updated issues
        renderIssues();
        
        // Reset form and webcam
        form.reset();
        capturedImageData = null;
        const imagePreview = document.getElementById('imagePreview');
        const previewImage = document.getElementById('previewImage');
        if (imagePreview) imagePreview.style.display = 'none';
        if (previewImage) previewImage.src = '';
        if (webcamStream) {
            webcamStream.getTracks().forEach(track => track.stop());
            webcamStream = null;
        }
        
        // Show success message
        showNotification('Issue reported successfully! Thank you for contributing to your community.');
        
        // Scroll to issues section
        const issuesSection = document.querySelector('#issues');
        if (issuesSection) {
            try {
                issuesSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
            } catch (e) {
                issuesSection.scrollIntoView();
            }
        }
    });
}

// Filter functionality
function initializeFilters() {
    const filterButtons = document.querySelectorAll('.filter-btn');
    const issueSearch = document.getElementById('issueSearch');
    
    filterButtons.forEach(button => {
        button.addEventListener('click', function() {
            // Update active filter
            filterButtons.forEach(btn => btn.classList.remove('active'));
            this.classList.add('active');
            
            // Filter issues
            const filter = this.getAttribute('data-filter');
            renderIssues(filter);
        });
    });

    if (issueSearch) {
        issueSearch.addEventListener('input', function() {
            currentIssueSearch = this.value.trim().toLowerCase();
            const activeFilter = document.querySelector('.filter-btn.active');
            renderIssues(activeFilter ? activeFilter.getAttribute('data-filter') : 'all');
        });
    }
}

// Render issues
function renderIssues(filter = 'all') {
    const issuesGrid = document.getElementById('issuesGrid');
    if (!issuesGrid) {
        console.error('Issues grid not found');
        return;
    }
    
    let filteredIssues = issues;

    // Apply filter
    if (filter !== 'all') {
        filteredIssues = issues.filter(issue => {
            if (filter === 'pending') return issue.status === 'pending';
            if (filter === 'in-progress') return issue.status === 'in-progress';
            if (filter === 'resolved') return issue.status === 'resolved';
            return true;
        });
    }

    if (currentIssueSearch) {
        filteredIssues = filteredIssues.filter(issue => {
            const searchableText = [issue.title, issue.description, issue.location, issue.category]
                .filter(Boolean)
                .join(' ')
                .toLowerCase();
            return searchableText.includes(currentIssueSearch);
        });
    }

    // Sort by date (newest first)
    try {
        filteredIssues.sort((a, b) => {
            const dateA = a.date ? new Date(a.date) : new Date(0);
            const dateB = b.date ? new Date(b.date) : new Date(0);
            return dateB - dateA;
        });
    } catch (e) {
        console.error('Error sorting issues:', e);
    }

    // Clear grid
    issuesGrid.innerHTML = '';

    // Render each issue
    if (filteredIssues.length === 0) {
        issuesGrid.innerHTML = '<p style="text-align: center; color: var(--gray-600); grid-column: 1 / -1; padding: 2rem;">No issues found in this category.</p>';
        return;
    }

    filteredIssues.forEach(issue => {
        try {
            const issueCard = createIssueCard(issue);
            if (issueCard) {
                issuesGrid.appendChild(issueCard);
            }
        } catch (e) {
            console.error('Error creating issue card:', e, issue);
        }
    });
}

// Create issue card element
function createIssueCard(issue) {
    const card = document.createElement('div');
    card.className = 'issue-card';

    const categoryLabels = {
        'pothole': 'Pothole',
        'garbage': 'Garbage',
        'water': 'Water Leak',
        'streetlight': 'Streetlight',
        'safety': 'Safety',
        'other': 'Other'
    };

    const statusLabels = {
        'pending': 'Pending',
        'in-progress': 'In Progress',
        'resolved': 'Resolved'
    };

    const statusClasses = {
        'pending': 'status-pending',
        'in-progress': 'status-in-progress',
        'resolved': 'status-resolved'
    };

    // Safely get values with defaults
    const title = escapeHtml(issue.title || 'Untitled Issue');
    const category = categoryLabels[issue.category] || 'Other';
    const description = escapeHtml(issue.description || 'No description provided.');
    const location = escapeHtml(issue.location || 'Location not specified');
    const status = issue.status || 'pending';
    const statusLabel = statusLabels[status] || 'Pending';
    const statusClass = statusClasses[status] || 'status-pending';
    const supportCount = issue.supportCount || 0;
    const photo = issue.photo || '';

    card.innerHTML = `
        <div class="issue-header">
            <div>
                <h3 class="issue-title">${title}</h3>
                <span class="issue-category">${category}</span>
            </div>
        </div>
        ${photo ? `<div class="issue-photo"><img src="${photo}" alt="Issue photo" loading="lazy" onerror="this.style.display='none'"></div>` : ''}
        <p class="issue-description">${description}</p>
        <div class="issue-location">
            <span>📍</span>
            <span>${location}</span>
        </div>
        <div class="issue-footer">
            <span class="status-badge ${statusClass}">${statusLabel}</span>
            <button type="button" class="support-indicator" aria-label="Support ${title}">
                <span>👍</span>
                <span class="support-count">${supportCount}</span>
                <span>support</span>
            </button>
        </div>
    `;

    // Add click handler to increase support
    const supportIndicator = card.querySelector('.support-indicator');
    supportIndicator.style.cursor = 'pointer';
    supportIndicator.addEventListener('click', async function() {
        if (supabaseClient) {
            if (!currentUser || !currentUser.id) {
                showNotification('Please login to support an issue.');
                return;
            }

            const { error } = await supabaseClient.from('issue_votes').insert({
                issue_id: issue.id,
                user_id: currentUser.id
            });
            if (error && error.code !== '23505') {
                console.error('Error saving Supabase vote:', error);
                showNotification('Your support could not be saved.');
                return;
            }
            await loadIssuesFromSupabase();
            showNotification(error ? 'You already supported this issue.' : 'Thank you for showing support!');
            return;
        }

        issue.supportCount++;
        saveIssues();
        renderIssues(document.querySelector('.filter-btn.active').getAttribute('data-filter'));
        showNotification('Thank you for showing support!');
    });

    return card;
}

// Utility function to escape HTML
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Show notification
function showNotification(message) {
    // Remove existing notification if any
    const existing = document.querySelector('.notification');
    if (existing) {
        existing.remove();
    }

    // Create notification element
    const notification = document.createElement('div');
    notification.className = 'notification';
    notification.textContent = message;
    notification.style.cssText = `
        position: fixed;
        top: 100px;
        right: 20px;
        background: var(--primary-blue);
        color: white;
        padding: 1rem 1.5rem;
        border-radius: 8px;
        box-shadow: var(--shadow-xl);
        z-index: 10000;
        animation: slideIn 0.3s ease;
        max-width: 300px;
    `;

    // Add animation
    const style = document.createElement('style');
    style.textContent = `
        @keyframes slideIn {
            from {
                transform: translateX(400px);
                opacity: 0;
            }
            to {
                transform: translateX(0);
                opacity: 1;
            }
        }
    `;
    document.head.appendChild(style);

    document.body.appendChild(notification);

    // Remove after 3 seconds
    setTimeout(() => {
        notification.style.animation = 'slideIn 0.3s ease reverse';
        setTimeout(() => {
            notification.remove();
            style.remove();
        }, 300);
    }, 3000);
}

// Emergency functionality
function initializeEmergency() {
    const floatingEmergencyBtn = document.getElementById('floatingEmergencyBtn');
    
    if (floatingEmergencyBtn) {
        floatingEmergencyBtn.addEventListener('click', function() {
            const emergencySection = document.querySelector('#emergency');
            if (emergencySection) {
                emergencySection.scrollIntoView({ behavior: 'smooth' });
                // Update active nav link
                const navLinks = document.querySelectorAll('.nav-link');
                navLinks.forEach(l => l.classList.remove('active'));
                const emergencyNav = document.querySelector('.emergency-nav');
                if (emergencyNav) {
                    emergencyNav.classList.add('active');
                }
            }
        });
    }

    // Add click confirmation for emergency calls
    const emergencyCallButtons = document.querySelectorAll('.emergency-call-btn');
    emergencyCallButtons.forEach(button => {
        button.addEventListener('click', function(e) {
            const phoneNumber = this.getAttribute('href').replace('tel:', '');
            const serviceName = this.closest('.emergency-card').querySelector('h3').textContent;
            
            // Show confirmation (optional - can be removed for faster access)
            if (confirm(`Call ${phoneNumber} for ${serviceName}?`)) {
                // The tel: link will handle the call
                return true;
            } else {
                e.preventDefault();
            }
        });
    });
}

// Update active nav link on scroll
window.addEventListener('scroll', function() {
    const sections = document.querySelectorAll('section[id]');
    const navLinks = document.querySelectorAll('.nav-link');
    
    let current = '';
    sections.forEach(section => {
        const sectionTop = section.offsetTop;
        const sectionHeight = section.clientHeight;
        if (window.pageYOffset >= sectionTop - 100) {
            current = section.getAttribute('id');
        }
    });

    navLinks.forEach(link => {
        link.classList.remove('active');
        if (link.getAttribute('href') === `#${current}`) {
            link.classList.add('active');
        }
    });
});

// Authentication Functions
function checkAuthStatus() {
    const userData = localStorage.getItem('currentUser');
    if (userData) {
        try {
            currentUser = JSON.parse(userData);
            if (currentUser && currentUser.email) {
                updateUIForLoggedInUser();
            } else {
                // Invalid user data, clear it
                localStorage.removeItem('currentUser');
                currentUser = null;
            }
        } catch (e) {
            console.error('Error parsing user data:', e);
            localStorage.removeItem('currentUser');
            currentUser = null;
        }
    }
}

function initializeAuth() {
    const loginBtn = document.getElementById('loginBtn');
    const loginModal = document.getElementById('loginModal');
    const closeModal = document.getElementById('closeModal');
    const showSignup = document.getElementById('showSignup');
    const showLogin = document.getElementById('showLogin');
    const loginForm = document.getElementById('loginFormElement');
    const signupForm = document.getElementById('signupFormElement');
    const userProfileBtn = document.getElementById('userProfileBtn');
    const userDropdown = document.getElementById('userDropdown');
    const logoutBtn = document.getElementById('logoutBtn');

    // Open modal
    if (loginBtn) {
        loginBtn.addEventListener('click', function() {
            loginModal.classList.add('active');
            document.getElementById('loginForm').classList.add('active');
            document.getElementById('signupForm').classList.remove('active');
        });
    }

    // Close modal
    if (closeModal) {
        closeModal.addEventListener('click', function() {
            loginModal.classList.remove('active');
        });
    }

    // Close on overlay click
    if (loginModal) {
        loginModal.addEventListener('click', function(e) {
            if (e.target === loginModal) {
                loginModal.classList.remove('active');
            }
        });
    }

    // Switch to signup
    if (showSignup) {
        showSignup.addEventListener('click', function(e) {
            e.preventDefault();
            document.getElementById('loginForm').classList.remove('active');
            document.getElementById('signupForm').classList.add('active');
        });
    }

    // Switch to login
    if (showLogin) {
        showLogin.addEventListener('click', function(e) {
            e.preventDefault();
            document.getElementById('signupForm').classList.remove('active');
            document.getElementById('loginForm').classList.add('active');
        });
    }

    // Signup form
    if (signupForm) {
        signupForm.addEventListener('submit', function(e) {
            e.preventDefault();
            handleSignup();
        });
    }

    // Login form
    if (loginForm) {
        loginForm.addEventListener('submit', function(e) {
            e.preventDefault();
            handleLogin();
        });
    }

    // User profile dropdown
    if (userProfileBtn) {
        userProfileBtn.addEventListener('click', function(e) {
            e.stopPropagation();
            userDropdown.classList.toggle('active');
        });
    }

    // Close dropdown on outside click
    document.addEventListener('click', function(e) {
        if (userDropdown && userProfileBtn && !userProfileBtn.contains(e.target) && !userDropdown.contains(e.target)) {
            userDropdown.classList.remove('active');
        }
    });

    // Logout
    if (logoutBtn) {
        logoutBtn.addEventListener('click', function() {
            handleLogout();
        });
    }

    // Profile and My Issues navigation
    const profileLink = document.querySelector('a[href="#profile"]');
    const myIssuesLink = document.querySelector('a[href="#my-issues"]');
    
    if (profileLink) {
        profileLink.addEventListener('click', function(e) {
            e.preventDefault();
            console.log('Profile link clicked, current user:', currentUser);
            showProfile();
            if (userDropdown) userDropdown.classList.remove('active');
        });
    }

    if (myIssuesLink) {
        myIssuesLink.addEventListener('click', function(e) {
            e.preventDefault();
            showMyIssues();
            if (userDropdown) userDropdown.classList.remove('active');
        });
    }

    // Password visibility toggle
    const toggleLoginPassword = document.getElementById('toggleLoginPassword');
    const toggleSignupPassword = document.getElementById('toggleSignupPassword');
    const loginPasswordInput = document.getElementById('loginPassword');
    const signupPasswordInput = document.getElementById('signupPassword');

    if (toggleLoginPassword && loginPasswordInput) {
        toggleLoginPassword.addEventListener('click', function() {
            const type = loginPasswordInput.getAttribute('type') === 'password' ? 'text' : 'password';
            loginPasswordInput.setAttribute('type', type);
            toggleLoginPassword.querySelector('.eye-icon').textContent = type === 'password' ? '👁️' : '🙈';
        });
    }

    if (toggleSignupPassword && signupPasswordInput) {
        toggleSignupPassword.addEventListener('click', function() {
            const type = signupPasswordInput.getAttribute('type') === 'password' ? 'text' : 'password';
            signupPasswordInput.setAttribute('type', type);
            toggleSignupPassword.querySelector('.eye-icon').textContent = type === 'password' ? '👁️' : '🙈';
        });
    }
}

async function handleSignup() {
    const name = document.getElementById('signupName').value;
    const email = document.getElementById('signupEmail').value.trim().toLowerCase();
    const phone = document.getElementById('signupPhone').value;
    const password = document.getElementById('signupPassword').value;
    const location = document.getElementById('signupLocation').value || 'Not specified';

    // Validate email format (including Gmail) - more lenient
    if (!email || email.length < 5 || !email.includes('@') || !email.includes('.')) {
        showNotification('Please enter a valid email address (e.g., user@gmail.com)');
        return;
    }
    
    // Basic email validation
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/i;
    if (!emailPattern.test(email)) {
        showNotification('Please enter a valid email address (e.g., user@gmail.com)');
        return;
    }

    if (supabaseClient) {
        const { data, error } = await supabaseClient.auth.signUp({
            email,
            password,
            options: { data: { name, phone, location } }
        });
        if (error) {
            showNotification(error.message);
            return;
        }
        if (!data.session) {
            showNotification('Account created. Check your email to confirm it, then login.');
            document.getElementById('signupForm').classList.remove('active');
            document.getElementById('loginForm').classList.add('active');
            return;
        }
        currentUser = { id: data.user.id, name, email, phone, location, joinDate: new Date().toISOString().split('T')[0] };
        await supabaseClient.from('profiles').upsert({ id: data.user.id, name, phone, location });
        localStorage.setItem('currentUser', JSON.stringify(currentUser));
        showNotification('Account created successfully! Welcome to QuickFix-Crowd!');
        document.getElementById('loginModal').classList.remove('active');
        updateUIForLoggedInUser();
        document.getElementById('signupFormElement').reset();
        return;
    }

    // Check if user already exists
    const users = JSON.parse(localStorage.getItem('users') || '[]');
    const existingUser = users.find(u => u.email.toLowerCase() === email);

    if (existingUser) {
        showNotification('Email already registered. Please login instead.');
        return;
    }

    // Create new user
    const newUser = {
        id: Date.now().toString(),
        name: name,
        email: email,
        phone: phone,
        location: location,
        password: password, // In production, this should be hashed
        joinDate: new Date().toISOString().split('T')[0]
    };

    users.push(newUser);
    localStorage.setItem('users', JSON.stringify(users));

    // Auto login
    currentUser = newUser;
    localStorage.setItem('currentUser', JSON.stringify(currentUser));
    
    console.log('User created:', newUser);
    console.log('Current user set:', currentUser);
    
    showNotification('Account created successfully! Welcome to QuickFix-Crowd!');
    document.getElementById('loginModal').classList.remove('active');
    updateUIForLoggedInUser();
    document.getElementById('signupFormElement').reset();
    
    // Automatically show profile after signup
    setTimeout(() => {
        showProfile();
    }, 500);
    
    // Refresh issues to show user-specific data
    renderIssues();
}

async function handleLogin() {
    const email = document.getElementById('loginEmail').value.trim().toLowerCase();
    const password = document.getElementById('loginPassword').value;

    // Validate email format - more lenient
    if (!email || email.length < 5 || !email.includes('@') || !email.includes('.')) {
        showNotification('Please enter a valid email address (e.g., user@gmail.com)');
        return;
    }
    
    // Basic email validation
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/i;
    if (!emailPattern.test(email)) {
        showNotification('Please enter a valid email address (e.g., user@gmail.com)');
        return;
    }

    if (supabaseClient) {
        const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
        if (error) {
            showNotification('Invalid email or password. Please try again.');
            return;
        }
        const metadata = data.user.user_metadata || {};
        currentUser = {
            id: data.user.id,
            name: metadata.name || email.split('@')[0],
            email,
            phone: metadata.phone || 'Not provided',
            location: metadata.location || 'Not specified'
        };
        localStorage.setItem('currentUser', JSON.stringify(currentUser));
        showNotification('Login successful! Welcome back, ' + currentUser.name + '!');
        document.getElementById('loginModal').classList.remove('active');
        updateUIForLoggedInUser();
        document.getElementById('loginFormElement').reset();
        return;
    }

    let users = [];
    try {
        users = JSON.parse(localStorage.getItem('users') || '[]');
    } catch (e) {
        console.error('Error loading users from localStorage:', e);
        showNotification('Error loading user data. Please try again.');
        return;
    }
    
    const user = users.find(u => u.email.toLowerCase() === email && u.password === password);

    if (!user) {
        showNotification('Invalid email or password. Please try again.');
        return;
    }

    currentUser = user;
    try {
        localStorage.setItem('currentUser', JSON.stringify(currentUser));
    } catch (e) {
        console.error('Error saving current user to localStorage:', e);
    }
    
    console.log('User logged in:', currentUser);
    
    showNotification('Login successful! Welcome back, ' + currentUser.name + '!');
    document.getElementById('loginModal').classList.remove('active');
    updateUIForLoggedInUser();
    document.getElementById('loginFormElement').reset();
    
    // Automatically show profile after login
    setTimeout(() => {
        showProfile();
    }, 500);
    
    // Refresh issues to show user-specific data
    renderIssues();
}

async function handleLogout() {
    if (supabaseClient) {
        await supabaseClient.auth.signOut();
    }
    currentUser = null;
    localStorage.removeItem('currentUser');
    updateUIForLoggedOutUser();
    showNotification('You have been logged out successfully.');
    window.location.href = '#home';
}

function updateUIForLoggedInUser() {
    const loginBtn = document.getElementById('loginBtn');
    const userMenu = document.getElementById('userMenu');
    const userNameDisplay = document.getElementById('userNameDisplay');

    console.log('Updating UI for logged in user:', currentUser);

    if (loginBtn) loginBtn.style.display = 'none';
    if (userMenu) {
        userMenu.style.display = 'flex';
    }
    if (userNameDisplay && currentUser) {
        userNameDisplay.textContent = currentUser.name || 'User';
        console.log('User name displayed:', currentUser.name);
    }
    
    // Ensure profile section is accessible and visible
    const profileSection = document.getElementById('profile');
    if (profileSection) {
        profileSection.style.display = 'block';
    }
    
    // Ensure profile link is accessible
    const profileLink = document.querySelector('a[href="#profile"]');
    if (profileLink) {
        profileLink.style.display = 'block';
    }
}

function updateUIForLoggedOutUser() {
    const loginBtn = document.getElementById('loginBtn');
    const userMenu = document.getElementById('userMenu');
    const profileSection = document.getElementById('profile');
    const myIssuesSection = document.getElementById('my-issues');

    if (loginBtn) loginBtn.style.display = 'inline-block';
    if (userMenu) userMenu.style.display = 'none';
    if (profileSection) profileSection.style.display = 'none';
    if (myIssuesSection) myIssuesSection.style.display = 'none';
}

function showProfile() {
    // Check if user is logged in
    if (!currentUser) {
        // Try to load from localStorage
        const userData = localStorage.getItem('currentUser');
        if (userData) {
            try {
                currentUser = JSON.parse(userData);
            } catch (e) {
                console.error('Error parsing user data:', e);
                showNotification('Please login to view your profile.');
                document.getElementById('loginModal').classList.add('active');
                return;
            }
        } else {
            showNotification('Please login to view your profile.');
            document.getElementById('loginModal').classList.add('active');
            return;
        }
    }

    console.log('Showing profile for user:', currentUser);

    // Ensure we have the latest user data from localStorage
    const users = JSON.parse(localStorage.getItem('users') || '[]');
    const updatedUser = users.find(u => u.id === currentUser.id);
    if (updatedUser) {
        currentUser = updatedUser;
        localStorage.setItem('currentUser', JSON.stringify(currentUser));
        console.log('Updated user data:', currentUser);
    }

    // Get all profile elements
    const profileNameEl = document.getElementById('profileName');
    const profileEmailEl = document.getElementById('profileEmail');
    const profilePhoneEl = document.getElementById('profilePhone');
    const profileLocationEl = document.getElementById('profileLocation');
    const profileJoinDateEl = document.getElementById('profileJoinDate');
    const profileIssuesCountEl = document.getElementById('profileIssuesCount');

    // Update profile information
    if (profileNameEl) {
        profileNameEl.textContent = currentUser.name || 'User';
        console.log('Profile name set:', currentUser.name);
    }
    if (profileEmailEl) {
        profileEmailEl.textContent = currentUser.email || 'Not provided';
        console.log('Profile email set:', currentUser.email);
    }
    if (profilePhoneEl) {
        profilePhoneEl.textContent = currentUser.phone || 'Not provided';
    }
    if (profileLocationEl) {
        profileLocationEl.textContent = currentUser.location || 'Not specified';
    }
    
    if (profileJoinDateEl) {
        if (currentUser.joinDate) {
            try {
                profileJoinDateEl.textContent = new Date(currentUser.joinDate).toLocaleDateString('en-US', { 
                    year: 'numeric', 
                    month: 'long', 
                    day: 'numeric' 
                });
            } catch (e) {
                profileJoinDateEl.textContent = currentUser.joinDate || 'Unknown';
            }
        } else {
            profileJoinDateEl.textContent = 'Unknown';
        }
    }

    // Count user's issues
    const userIssues = issues.filter(issue => issue.userId === currentUser.id);
    if (profileIssuesCountEl) {
        profileIssuesCountEl.textContent = userIssues.length;
        console.log('User issues count:', userIssues.length);
    }

    // Show profile section and scroll to it
    const profileSection = document.getElementById('profile');
    if (profileSection) {
        profileSection.style.display = 'block';
        setTimeout(() => {
            profileSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 100);
    } else {
        console.error('Profile section not found!');
    }
    
    // Update active nav link
    const navLinks = document.querySelectorAll('.nav-link');
    navLinks.forEach(link => {
        link.classList.remove('active');
        if (link.getAttribute('href') === '#profile') {
            link.classList.add('active');
        }
    });
}

function showMyIssues() {
    if (!currentUser) {
        showNotification('Please login to view your issues.');
        document.getElementById('loginModal').classList.add('active');
        return;
    }

    const myIssuesGrid = document.getElementById('myIssuesGrid');
    if (!myIssuesGrid) {
        console.error('My issues grid not found');
        return;
    }
    
    const userIssues = issues.filter(issue => issue.userId === currentUser.id);

    myIssuesGrid.innerHTML = '';

    if (userIssues.length === 0) {
        myIssuesGrid.innerHTML = '<p style="text-align: center; color: var(--gray-600); grid-column: 1 / -1; padding: 2rem;">You haven\'t reported any issues yet. <a href="#report" style="color: var(--primary-blue);">Report your first issue!</a></p>';
    } else {
        userIssues.forEach(issue => {
            try {
                const issueCard = createIssueCard(issue);
                if (issueCard) {
                    myIssuesGrid.appendChild(issueCard);
                }
            } catch (e) {
                console.error('Error creating issue card:', e, issue);
            }
        });
    }

    const myIssuesSection = document.getElementById('my-issues');
    if (myIssuesSection) {
        myIssuesSection.style.display = 'block';
        setTimeout(() => {
            myIssuesSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 100);
    }
}