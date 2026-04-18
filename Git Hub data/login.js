// login.js
// Handles authentication flow, signup toggle, and verification

lucide.createIcons();

let currentExpectedCode = null;
let isSignUpMode = false;

document.addEventListener('DOMContentLoaded', () => {
    const loginForm = document.getElementById('login-form');
    const submitBtn = document.getElementById('submit-btn');
    const googleBtn = document.getElementById('google-login');
    const toggleAuthBtn = document.getElementById('toggle-auth-mode');
    
    // UI Elements for Toggle
    const authTitle = document.getElementById('auth-title');
    const authSubtitle = document.getElementById('auth-subtitle');
    const nameGroup = document.getElementById('name-group');
    const loginOptionsRow = document.getElementById('login-options-row');
    const submitText = document.getElementById('submit-text');
    const googleText = document.getElementById('google-text');
    const toggleText = document.getElementById('toggle-text');

    // Verification Elements
    const verificationModal = document.getElementById('verification-modal');
    const verificationForm = document.getElementById('verification-form');
    const verifyBtn = document.getElementById('verify-btn');
    const resendBtn = document.getElementById('resend-code');

    // Initialize Google Auth
    setTimeout(() => {
        if(window.gmailService) {
            window.gmailService.initClient((token) => {
                redirectOnSuccess();
            });
        }
    }, 500);

    // Toggle Sign In / Sign Up
    toggleAuthBtn.addEventListener('click', (e) => {
        e.preventDefault();
        isSignUpMode = !isSignUpMode;
        
        if (isSignUpMode) {
            authTitle.textContent = "Create Account";
            authSubtitle.textContent = "Set up your Personal Chief of Staff.";
            nameGroup.style.display = "flex";
            loginOptionsRow.style.display = "none";
            submitText.textContent = "Sign Up";
            googleText.textContent = "Sign up with Google";
            toggleText.innerHTML = `Already have an account? <a href="#" id="toggle-auth-mode">Sign In</a>`;
        } else {
            authTitle.textContent = "Welcome Back";
            authSubtitle.textContent = "Authenticate to access your Chief of Staff.";
            nameGroup.style.display = "none";
            loginOptionsRow.style.display = "flex";
            submitText.textContent = "Sign In";
            googleText.textContent = "Sign in with Google";
            toggleText.innerHTML = `Don't have an account? <a href="#" id="toggle-auth-mode">Sign Up</a>`;
        }
        
        // Re-bind the dynamically changed listener
        document.getElementById('toggle-auth-mode').addEventListener('click', arguments.callee);
    });

    // Standard Form Submit
    loginForm.addEventListener('submit', (e) => {
        e.preventDefault();
        
        // Simulate initial Auth Check
        submitBtn.style.pointerEvents = 'none';
        submitBtn.innerHTML = '<div class="spinner"></div> Processing...';
        
        setTimeout(() => {
            submitBtn.innerHTML = `<span id="submit-text">${isSignUpMode ? 'Sign Up' : 'Sign In'}</span> <i data-lucide="arrow-right"></i>`;
            submitBtn.style.pointerEvents = 'auto';
            lucide.createIcons();
            
            redirectOnSuccess();
        }, 1000);
    });

    // Google Auth Click
    googleBtn.addEventListener('click', (e) => {
        e.preventDefault();
        
        if (!window.gmailService || !window.gmailService.tokenClient || window.gmailService.isMockClientId()) {
            // Simulated Google Login
            googleBtn.style.pointerEvents = 'none';
            googleBtn.innerHTML = '<div class="spinner"></div> Connecting...';
            
            setTimeout(() => {
                googleBtn.innerHTML = `<span id="google-text">${isSignUpMode ? 'Sign up with Google' : 'Sign in with Google'}</span>`;
                googleBtn.style.pointerEvents = 'auto';
                redirectOnSuccess();
            }, 1000);
            return;
        }

        // Real OAuth popup
        window.gmailService.requestAccessToken();
    });
});

function redirectOnSuccess() {
    showToast("Authentication successful. Redirecting...", "check-circle");
    setTimeout(() => {
        window.location.href = 'index.html';
    }, 800);
}

function showToast(message, iconName) {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerHTML = `
        <i data-lucide="${iconName}" class="toast-icon"></i>
        <div style="font-size: 0.875rem; font-weight: 500;">${message}</div>
    `;
    
    container.appendChild(toast);
    lucide.createIcons();
    
    // Force reflow
    toast.offsetHeight;
    
    setTimeout(() => {
        toast.classList.add('toast-fade-out');
        setTimeout(() => toast.remove(), 300);
    }, 5000); // Extended time so user can read the code
}
