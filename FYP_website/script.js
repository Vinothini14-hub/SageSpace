
/* =====================================================
   SAGESPACE
   Firebase Authentication + Dashboard + AI Monitoring
===================================================== */


/* =====================================================
   1. FIREBASE INITIALIZATION
===================================================== */

import { initializeApp } from
    "https://www.gstatic.com/firebasejs/13.1.0/firebase-app.js";

import {
    getAuth,
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    onAuthStateChanged,
    signOut,
    updateProfile
} from "https://www.gstatic.com/firebasejs/13.1.0/firebase-auth.js";

import {
    initializeFirestore,
    getDoc,
    doc,
    setDoc,
    addDoc,
    collection,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.1.0/firebase-firestore.js";


const firebaseConfig = {
    apiKey: "AIzaSyDyeXWJmBvsVB6lQQWWIPVexDtFi7ejo5k",
    authDomain: "sagespace-22326.firebaseapp.com",
    projectId: "sagespace-22326",
    storageBucket: "sagespace-22326.firebasestorage.app",
    messagingSenderId: "843040244117",
    appId: "1:843040244117:web:eef3957a6bec30df0d769c"
};

/* =====================================================
   BACKEND CONFIGURATION
===================================================== */

// Update this IP address to match your Flask backend server's IP
const BACKEND_IP = "172.30.57.192";
const API_BASE_URL = `http://${BACKEND_IP}:5001`;

const firebaseApp = initializeApp(firebaseConfig);
const auth = getAuth(firebaseApp);
const db = initializeFirestore(firebaseApp, {
    experimentalForceLongPolling: true
});
console.log("SageSpace Firebase initialized.");


/* =====================================================
   2. HTML ELEMENTS
===================================================== */

// Authentication

const authContainer = document.getElementById("authContainer");
const dashboardContainer = document.getElementById("dashboardContainer");

const loginForm = document.getElementById("loginForm");
const registerForm = document.getElementById("registerForm");

const authMessage = document.getElementById("authMessage");

const loginEmail = document.getElementById("loginEmail");
const loginPassword = document.getElementById("loginPassword");

const registerName = document.getElementById("registerName");
const registerEmail = document.getElementById("registerEmail");
const registerPassword = document.getElementById("registerPassword");

const loginButton = document.getElementById("loginButton");
const registerButton = document.getElementById("registerButton");

const showRegister = document.getElementById("showRegister");
const showLogin = document.getElementById("showLogin");

// Student profile

const profileButton = document.getElementById("profileButton");
const profileModal = document.getElementById("profileModal");
const closeProfileButton = document.getElementById("closeProfileButton");
const logoutButton = document.getElementById("logoutButton");

// Dashboard student information

const welcomeGreeting = document.getElementById("welcomeGreeting");
const studentName = document.getElementById("studentName");
const profileInitial = document.getElementById("profileInitial");

// Profile information

const profileModalName = document.getElementById("profileModalName");
const profileModalEmail = document.getElementById("profileModalEmail");
const profileModalInitial = document.getElementById("profileModalInitial");

const profileDetailName = document.getElementById("profileDetailName");
const profileDetailEmail = document.getElementById("profileDetailEmail");

// Monitoring

const startMonitoringBtn = document.getElementById("startMonitoring");
const stopMonitoringBtn = document.getElementById("stopMonitoring");

const monitoringStatus = document.getElementById("monitoringStatus");
const monitoringMessage = document.getElementById("monitoringMessage");
const monitoringDot = document.getElementById("monitoringDot");

const cameraPreviewCard = document.getElementById("cameraPreviewCard");
const webcamPreview = document.getElementById("webcamPreview");

const audioStatus = document.getElementById("audioStatus");
const audioMessage = document.getElementById("audioMessage");

// Wellness

const breakButton = document.getElementById("breakButton");
const breakMessage = document.getElementById("breakMessage");


/* =====================================================
   3. GLOBAL STUDENT VARIABLE
===================================================== */

let currentStudent = null;
let lastEnvironmentSavedAt = 0;
let latestEnvironmentReadings = null;
let latestEnvironmentalPreferences = null;
let currentEnvironmentalAlertKey = "";

/* =====================================================
   FIRESTORE EMOTION STORAGE
===================================================== */

let lastEmotionSavedAt = 0;

async function saveEmotionObservation(emotion, confidence) {

    if (!currentStudent) {
        console.warn("No logged-in student. Emotion not saved.");
        return;
    }

    const now = Date.now();

    // Save one observation every 10 seconds.
    if (now - lastEmotionSavedAt < 10000) {
        return;
    }

    lastEmotionSavedAt = now;

    try {

        await addDoc(collection(db, "emotion_observations"), {

            studentId: currentStudent.uid,
            emotion: emotion,
            confidence: confidence,
            observedAt: new Date().toISOString(),
            createdAt: serverTimestamp()

        });

        console.log("Emotion observation saved:", emotion);

    } catch (error) {

        console.error("Firestore emotion storage error:", error);

    }
}

/* =====================================================
   4. SWITCH BETWEEN LOGIN AND REGISTRATION
===================================================== */

if (showRegister) {

    showRegister.addEventListener("click", function (event) {

        event.preventDefault();

        loginForm.hidden = true;
        registerForm.hidden = false;

        if (authMessage) {
            authMessage.textContent = "";
        }

    });

}

if (showLogin) {

    showLogin.addEventListener("click", function (event) {

        event.preventDefault();

        registerForm.hidden = true;
        loginForm.hidden = false;

        if (authMessage) {
            authMessage.textContent = "";
        }

    });

}


/* =====================================================
   5. STUDENT REGISTRATION
===================================================== */

if (registerButton) {

    registerButton.addEventListener("click", async function (event) {

        event.preventDefault();

        const name = registerName.value.trim();
        const email = registerEmail.value.trim();
        const password = registerPassword.value;

        if (!name || !email || !password) {

            authMessage.textContent =
                "Please complete all fields.";

            return;

        }

        if (password.length < 6) {

            authMessage.textContent =
                "Password must contain at least 6 characters.";

            return;

        }

        registerButton.disabled = true;
        authMessage.textContent =
            "Creating your SageSpace account...";

        try {

            const credential =
                await createUserWithEmailAndPassword(
                    auth,
                    email,
                    password
                );

            const user = credential.user;

            await updateProfile(user, {
                displayName: name
            });

            await setDoc(doc(db, "users", user.uid), {

                name: name,
                email: email,
                role: "student",
                createdAt: serverTimestamp()

            });

            authMessage.textContent =
                "Your account has been created successfully!";

            console.log("Student registered:", user.uid);

        } catch (error) {

            console.error("Registration error:", error);

            const errorMessages = {

                "auth/email-already-in-use":
                    "This email is already registered.",

                "auth/invalid-email":
                    "Please enter a valid email address.",

                "auth/weak-password":
                    "Please choose a stronger password.",

                "auth/network-request-failed":
                    "Network error. Please check your internet connection."

            };

            authMessage.textContent =
                errorMessages[error.code] ||
                "Unable to create your account. Please try again.";

        } finally {

            registerButton.disabled = false;

        }

    });

}


/* =====================================================
   6. STUDENT LOGIN
===================================================== */

if (loginButton) {

    loginButton.addEventListener("click", async function (event) {

        event.preventDefault();

        const email = loginEmail.value.trim();
        const password = loginPassword.value;

        if (!email || !password) {

            authMessage.textContent =
                "Please enter your email and password.";

            return;

        }

        loginButton.disabled = true;
        authMessage.textContent = "Logging in...";

        try {

            const credential =
                await signInWithEmailAndPassword(
                    auth,
                    email,
                    password
                );

            console.log(
                "Student logged in:",
                credential.user.uid
            );

            authMessage.textContent =
                "Login successful! Welcome to SageSpace.";

        } catch (error) {

            console.error("Login error:", error);

            const errorMessages = {

                "auth/invalid-credential":
                    "Incorrect email or password.",

                "auth/user-not-found":
                    "No account was found with this email.",

                "auth/wrong-password":
                    "Incorrect password.",

                "auth/invalid-email":
                    "Please enter a valid email address.",

                "auth/too-many-requests":
                    "Too many attempts. Please try again later."

            };

            authMessage.textContent =
                errorMessages[error.code] ||
                "Login failed. Please check your details.";

        } finally {

            loginButton.disabled = false;

        }

    });

}


/* =====================================================
   7. STUDENT PROFILE POP-UP
===================================================== */

function openStudentProfile() {

    if (!currentStudent || !profileModal) {
        return;
    }

    const name =
        currentStudent.displayName || "Student";

    const email =
        currentStudent.email || "-";

    if (profileModalName) {
        profileModalName.textContent = name;
    }

    if (profileModalEmail) {
        profileModalEmail.textContent = email;
    }

    if (profileDetailName) {
        profileDetailName.textContent = name;
    }

    if (profileDetailEmail) {
        profileDetailEmail.textContent = email;
    }

    if (profileModalInitial) {
        profileModalInitial.textContent =
            name.charAt(0).toUpperCase();
    }

    profileModal.hidden = false;

}


function closeStudentProfile() {

    if (profileModal) {
        profileModal.hidden = true;
    }

}


if (profileButton) {

    profileButton.addEventListener(
        "click",
        openStudentProfile
    );

}


if (closeProfileButton) {

    closeProfileButton.addEventListener(
        "click",
        closeStudentProfile
    );

}


// Close profile when clicking outside the modal

if (profileModal) {

    profileModal.addEventListener("click", function (event) {

        if (event.target === profileModal) {
            closeStudentProfile();
        }

    });

}


// Close profile using Escape key

document.addEventListener("keydown", function (event) {

    if (
        event.key === "Escape" &&
        profileModal &&
        !profileModal.hidden
    ) {
        closeStudentProfile();
    }

});
async function loadEnvironmentPreferences() {

    if (!currentStudent) return null;

    try {

        const preferenceRef = doc(
            db,
            "students",
            currentStudent.uid,
            "preferences",
            "environmental"
        );

        const preferenceSnap = await getDoc(preferenceRef);

        if (preferenceSnap.exists()) {
            environmentalPreferencesSaved = true;

            const preferences = preferenceSnap.data();

            const temperatureInput = document.getElementById("preferredTemperature");

if (temperatureInput) {
    temperatureInput.value = preferences.temperatureCategory || "moderate";
}

            const lightingInput = document.getElementById("preferredLighting");

            if (lightingInput) {
                lightingInput.value = preferences.lightingCategory || "moderate";
            }

            return preferences;
        }
        environmentalPreferencesSaved = false;
        return null;

    } catch (error) {

        console.error("Error loading environmental preferences:", error);

        return null;
    }
}
  // 8. FIREBASE AUTHENTICATION STATE
  // Show dashboard only when a student is logged in

onAuthStateChanged(auth, function (user) {

    if (user) {

        currentStudent = user;
        loadEnvironmentPreferences();
        // Register authenticated student with Flask
user.getIdToken().then(async (token) => {

    try {
        const response = await fetch(
            `${API_BASE_URL}/set-active-student`,
            {
                method: "POST",
                headers: {
                    "Authorization": "Bearer " + token,
                    "Content-Type": "application/json"
                }
            }
        );

        const result = await response.json();

        console.log("Student session:", result);
if (result.success) {

    loadEnvironmentalData();

    if (window.sageSpaceEnvironmentalInterval) {
        clearInterval(window.sageSpaceEnvironmentalInterval);
    }

    window.sageSpaceEnvironmentalInterval =
        setInterval(loadEnvironmentalData, 5000);

}
    } catch (error) {
        console.error("Student session registration failed:", error);
    }

});

        if (authContainer) {
            authContainer.hidden = true;
        }

        if (dashboardContainer) {
            dashboardContainer.hidden = false;
        }

        const name =
            user.displayName || "Student";

        if (welcomeGreeting) {
            welcomeGreeting.textContent = "Good Day";
        }

        if (studentName) {
            studentName.textContent = name;
        }

        if (profileInitial) {
            profileInitial.textContent =
                name.charAt(0).toUpperCase();
        }

        console.log(
            "Dashboard opened for:",
            user.email
        );

    } else {

        currentStudent = null;

        if (authContainer) {
            authContainer.hidden = false;
        }

        if (dashboardContainer) {
            dashboardContainer.hidden = true;
        }

        // Make sure the profile closes after logout.

        closeStudentProfile();

        // Return to the login form.

        if (loginForm && registerForm) {
            loginForm.hidden = false;
            registerForm.hidden = true;
        }

        if (authMessage) {
            authMessage.textContent = "";
        }

        console.log("No student is currently logged in.");

    }

});


/* =====================================================
   9. LOGOUT BUTTON
===================================================== */

if (logoutButton) {

    logoutButton.addEventListener("click", async function (event) {

        event.preventDefault();

        const confirmed = confirm(
            "Are you sure you want to log out of SageSpace?"
        );

        if (!confirmed) {
            return;
        }

        logoutButton.disabled = true;
        logoutButton.textContent = "Logging out...";

        try {

            // Close profile pop-up.

            closeStudentProfile();

            // Stop camera, microphone and AI monitoring.

            stopMonitoringSession();

            // Sign out from Firebase.

            await signOut(auth);

            // onAuthStateChanged automatically displays login page.

            console.log("Student successfully logged out.");

        } catch (error) {

            console.error("Logout error:", error);

            alert("Unable to log out. Please try again.");

            logoutButton.disabled = false;
            logoutButton.textContent = "Logout";

        }

    });

} else {

    console.warn(
        "Logout button not found. Check that your HTML contains id='logoutButton'."
    );

}


/* =====================================================
   10. DISPLAY TODAY'S DATE
===================================================== */

const dateElement =
    document.getElementById("currentDate");

const today = new Date();

if (dateElement) {
    dateElement.textContent =
        today.toLocaleDateString("en-MY", {
            weekday: "short",
            day: "numeric",
            month: "short",
            year: "numeric"
        });
}


/* =====================================================
   11. PERSONALIZED GREETING
===================================================== */

const greetingElement =
    document.getElementById("greeting");

const currentHour = today.getHours();

if (greetingElement) {

    if (currentHour < 12) {

        greetingElement.textContent =
            "GOOD MORNING, A FRESH START";

    } else if (currentHour < 18) {

        greetingElement.textContent =
            "GOOD AFTERNOON, TAKE IT EASY";

    } else {

        greetingElement.textContent =
            "GOOD EVENING, TIME TO UNWIND";

    }

}


/* =====================================================
   12. MOBILE SIDEBAR
===================================================== */

const menuToggle =
    document.getElementById("menuToggle");

const sidebar =
    document.getElementById("sidebar");

if (menuToggle && sidebar) {

    menuToggle.addEventListener("click", function () {

        sidebar.classList.toggle("open");

    });

}


/* =====================================================
   13. NAVIGATION ACTIVE STATE
===================================================== */

const navLinks =
    document.querySelectorAll(".nav-link");

navLinks.forEach(function (link) {

    link.addEventListener("click", function () {

        navLinks.forEach(function (item) {

            item.classList.remove("active");

        });

        link.classList.add("active");

        if (sidebar) {
            sidebar.classList.remove("open");
        }

    });

});


/* =====================================================
   14. WELLNESS BREAK BUTTON
===================================================== */

if (breakButton && breakMessage) {

    breakButton.addEventListener("click", function () {

        breakMessage.textContent =
            "Take a moment. Breathe gently, relax and enjoy your little break. ♡";

        breakButton.textContent =
            "Enjoy your break ♡";

    });

}


console.log("Welcome to SageSpace!");


/* =====================================================
   15. STUDY SESSION AND WEBCAM
===================================================== */

const emotionResult =
    document.createElement("div");

emotionResult.id = "emotionResult";
emotionResult.style.padding = "15px";
emotionResult.style.marginTop = "15px";
emotionResult.style.borderRadius = "12px";
emotionResult.style.backgroundColor = "#eef4ed";
emotionResult.style.color = "#405c48";

emotionResult.textContent =
    "Emotion analysis will appear here.";

if (cameraPreviewCard) {
    cameraPreviewCard.appendChild(emotionResult);
}


/* =====================================================
   16. HIGH-STRESS WELLNESS REMINDER
===================================================== */

const stressReminderModal =
    document.getElementById("stressReminderModal");
    const highNoiseReminderModal =
    document.getElementById("highNoiseReminderModal");

const closeStressReminder =
    document.getElementById("closeStressReminder");

const dismissStressReminder =
    document.getElementById("dismissStressReminder");

const stressBreakButton =
    document.getElementById("stressBreakButton");

let stressReminderLastShownAt = 0;

const STRESS_REMINDER_COOLDOWN =
    10 * 60 * 1000;


function showStressReminder() {

    if (!stressReminderModal) {
        return;
    }

    const currentTime = Date.now();

    if (
        currentTime - stressReminderLastShownAt <
        STRESS_REMINDER_COOLDOWN
    ) {
        return;
    }

    stressReminderLastShownAt = currentTime;

    stressReminderModal.hidden = false;

    console.log("High-stress wellness reminder displayed.");

}

window.showStressReminder = showStressReminder;
function showHighNoiseReminder() {

    if (!highNoiseReminderModal) {
        return;
    }

    highNoiseReminderModal.hidden = false;

    console.log("High background noise reminder displayed.");

}


function closeStressReminderPopup() {

    if (stressReminderModal) {
        stressReminderModal.hidden = true;
    }

}


// Close reminder only. Monitoring continues.

if (closeStressReminder) {

    closeStressReminder.addEventListener(
        "click",
        closeStressReminderPopup
    );

}


// Maybe Later closes reminder only. Monitoring continues.

if (dismissStressReminder) {

    dismissStressReminder.addEventListener(
        "click",
        closeStressReminderPopup
    );

}


/// Take a Break pauses the Focus Timer and monitoring.

if (stressBreakButton) {

    stressBreakButton.addEventListener("click", function () {

        closeStressReminderPopup();

        // Pause the Focus Timer.
        clearInterval(focusInterval);
        focusInterval = null;
        focusPaused = true;

        // Pause camera and microphone monitoring.
        pauseMonitoringForBreak();

    });

}


// Close reminder when clicking outside.

if (stressReminderModal) {

    stressReminderModal.addEventListener("click", function (event) {

        if (event.target === stressReminderModal) {
            closeStressReminderPopup();
        }

    });

}
// HIGH BACKGROUND NOISE POPUP

const closeHighNoiseReminder =
    document.getElementById("closeHighNoiseReminder");

const dismissHighNoiseReminder =
    document.getElementById("dismissHighNoiseReminder");

function closeHighNoiseReminderPopup() {
    if (highNoiseReminderModal) {
        highNoiseReminderModal.hidden = true;
    }
}

if (closeHighNoiseReminder) {
    closeHighNoiseReminder.addEventListener(
        "click",
        closeHighNoiseReminderPopup
    );
}

if (dismissHighNoiseReminder) {
    dismissHighNoiseReminder.addEventListener(
        "click",
        closeHighNoiseReminderPopup
    );
}

if (highNoiseReminderModal) {
    highNoiseReminderModal.addEventListener("click", function (event) {
        if (event.target === highNoiseReminderModal) {
            closeHighNoiseReminderPopup();
        }
    });
}

/* =====================================================
   17. FACIAL SUMMARY DISPLAY
===================================================== */

const facialSummary =
    document.createElement("div");

facialSummary.id = "facialSummary";
facialSummary.style.padding = "15px";
facialSummary.style.marginTop = "10px";
facialSummary.style.borderRadius = "12px";
facialSummary.style.backgroundColor = "#f5f1e8";
facialSummary.style.color = "#405c48";

facialSummary.textContent =
    "Collecting facial observations...";

if (cameraPreviewCard) {
    cameraPreviewCard.appendChild(facialSummary);
}


/* =====================================================
   18. MONITORING VARIABLES
===================================================== */

let cameraStream = null;
let audioStream = null;

let highNoiseStartTime = null;
let highNoiseAlertShown = false;

let emotionMonitoring = false;
let analysisTimer = null;
let analysisInProgress = false;
let audioHistory = [];



/* =================================
   STUDY INSIGHTS
================================== */

function updateStudyInsights() {

    // 1. FACIAL EMOTION INSIGHTS

    const emotionElement =
        document.getElementById("emotionInsight");

    const emotionCounts =
        analyseFacialObservationWindow();

    const emotions =
        Object.entries(emotionCounts);

    if (emotionElement) {

        if (emotions.length === 0) {

            emotionElement.textContent =
                "Not enough facial observations collected yet.";

        } else {

            const mostFrequent =
                emotions.sort((a, b) => b[1] - a[1])[0];

            emotionElement.textContent =
                `The most frequently detected facial expression ` +
                `in your recent observations is ${mostFrequent[0]}. ` +
                `These detections are observational estimates, ` +
                `not definitive indicators of how you feel.`;
        }
    }


    // 2. AUDIO OBSERVATION INSIGHTS

    const audioElement =
        document.getElementById("audioInsight");

    if (audioElement) {

        if (audioHistory.length === 0) {

            audioElement.textContent =
                "Not enough audio observations collected yet.";

        } else {

            const recentAudio =
                audioHistory.slice(-5);

            const averageSound =
                recentAudio.reduce(
                    (total, item) => total + item.soundLevel,
                    0
                ) / recentAudio.length;

            let soundPattern;

            if (averageSound < -50) {
                soundPattern = "relatively quiet";
            } else if (averageSound <= -30) {
                soundPattern = "moderate";
            } else {
                soundPattern = "relatively high";
            }

            audioElement.textContent =
                `Recent sound observations indicate a ` +
                `${soundPattern} background sound level ` +
                `(average ${averageSound.toFixed(2)} dBFS).`;
        }
    }
    

// 3. STUDY ENVIRONMENT INSIGHTS
const environmentElement =
    document.getElementById("environmentInsight");

if (environmentElement) {
    if (!latestEnvironmentReadings ||
        !latestEnvironmentalPreferences) {

        environmentElement.textContent =
            "Environmental insights will appear when live readings and saved preferences are available.";

    } else {
        const temperature =
            latestEnvironmentReadings.temperature;

        const light =
            latestEnvironmentReadings.light;

        const preferences =
            latestEnvironmentalPreferences;

        const temperatureSuitable =
            temperature >= Number(preferences.tempMin) &&
            temperature <= Number(preferences.tempMax);

        const lightingSuitable =
            light >= Number(preferences.lightMin) &&
            light <= Number(preferences.lightMax);

        if (temperatureSuitable && lightingSuitable) {
            environmentElement.textContent =
                "Your current temperature and lighting readings match your saved study environment preferences.";
        } else if (!temperatureSuitable && !lightingSuitable) {
            environmentElement.textContent =
                "Your current temperature and lighting readings are both outside your saved preferences.";
        } else if (!temperatureSuitable) {
            environmentElement.textContent =
                "Your current lighting matches your preferences, while the temperature is outside your preferred range.";
        } else {
            environmentElement.textContent =
                "Your current temperature matches your preferences, while the lighting is outside your preferred range.";
        }
    }
}
}


// Refresh Study Insights every 5 seconds
setInterval(updateStudyInsights, 5000);
console.log("Study Insights refresh timer started");

let facialEmotionHistory = [];
let emotionScoreHistory = [];

const OBSERVATION_WINDOW =
    2 * 60 * 1000;

window.facialEmotionHistory =
    facialEmotionHistory;


/* =====================================================
   19. BACKEND URLS
===================================================== */

const AI_BACKEND_URL = `${API_BASE_URL}/analyze-emotion`;

const AI_VOICE_URL = `${API_BASE_URL}/analyze-voice`;

const AI_FUSION_URL = `${API_BASE_URL}/analyze-fusion`;

/* =====================================================
   20. AUDIO VARIABLES
===================================================== */

let audioRecorder = null;
let audioMonitoring = false;

let audioChunks = [];

let discardNextAudioRecording = false;





/* =====================================================
   21. REUSABLE MONITORING START FUNCTION
===================================================== */

async function startMonitoringSession() {

    if (emotionMonitoring || cameraStream) {
        return;
    }

    facialEmotionHistory = [];
    window.facialEmotionHistory = facialEmotionHistory;

    if (facialSummary) {
        facialSummary.textContent =
            "Collecting facial observations...";
    }

    stressReminderLastShownAt = 0;

    if (startMonitoringBtn) {
        startMonitoringBtn.disabled = true;
    }

    if (stopMonitoringBtn) {
        stopMonitoringBtn.disabled = true;
    }

    if (monitoringStatus) {
        monitoringStatus.textContent = "Connecting Camera...";
    }

    if (monitoringMessage) {
        monitoringMessage.textContent =
            "Please allow SageSpace to access your camera.";
    }

    try {

        if (
            !navigator.mediaDevices ||
            !navigator.mediaDevices.getUserMedia
        ) {
            throw new Error(
                "Camera access is unavailable. Please use localhost or HTTPS."
            );
        }

        cameraStream =
            await navigator.mediaDevices.getUserMedia({
                video: true,
                audio: false
            });

        webcamPreview.srcObject = cameraStream;
        cameraPreviewCard.hidden = false;

        await webcamPreview.play();

        await startAudioMonitoring();

        emotionMonitoring = true;

        emotionResult.textContent =
            "Starting facial emotion analysis...";

        setTimeout(() => {
            analyzeEmotionFrame();
        }, 1000);

        if (monitoringStatus) {
            monitoringStatus.textContent =
                "Session Active - Camera On";
        }

        if (monitoringMessage) {
            monitoringMessage.textContent =
                "Your camera is active. Your study session has started.";
        }

        if (monitoringDot) {
            monitoringDot.style.backgroundColor = "#6b9b78";
        }

        if (startMonitoringBtn) {
            startMonitoringBtn.disabled = true;
        }

        if (stopMonitoringBtn) {
            stopMonitoringBtn.disabled = false;
        }

        console.log("SageSpace monitoring started successfully.");

    } catch (error) {

        console.error("Camera error:", error);

        stopMonitoringSession();

        if (monitoringStatus) {
            monitoringStatus.textContent = "Camera Not Started";
        }

        if (monitoringMessage) {
            monitoringMessage.textContent =
                error.name === "NotAllowedError"
                    ? "Camera permission was denied. Please allow camera access."
                    : error.message;
        }

        if (monitoringDot) {
            monitoringDot.style.backgroundColor = "#c77b75";
        }

        if (startMonitoringBtn) {
            startMonitoringBtn.disabled = false;
        }

        if (stopMonitoringBtn) {
            stopMonitoringBtn.disabled = true;
        }

    }
}


/* =====================================================
   22. START MONITORING BUTTON
===================================================== */

if (startMonitoringBtn) {

    startMonitoringBtn.addEventListener("click", function (event) {

        event.preventDefault();

        startMonitoringSession();

    });

}


/* =====================================================
   23. STOP MONITORING BUTTON
===================================================== */

if (stopMonitoringBtn) {

    stopMonitoringBtn.addEventListener("click", function (event) {

        event.preventDefault();

        stopMonitoringSession();

    });

}


/* =====================================================
   22. PAUSE MONITORING FOR STUDENT BREAK
===================================================== */

function pauseMonitoringForBreak() {

    stopMonitoringSession({
        breakMode: true
    });

    if (monitoringStatus) {
        monitoringStatus.textContent =
            "Monitoring Paused — Break Time";
    }

    if (monitoringMessage) {
        monitoringMessage.textContent =
            "Enjoy your break. Monitoring is paused. Click Start Monitoring when you are ready.";
    }

    console.log("Monitoring paused for a student break.");

}


/* =====================================================
   23. STOP COMPLETE MONITORING SESSION
===================================================== */

function stopMonitoringSession({ breakMode = false } = {}) {

    // Stop facial emotion monitoring.

    emotionMonitoring = false;

    if (analysisTimer) {
        clearTimeout(analysisTimer);
        analysisTimer = null;
    }

    // Stop webcam.

    if (cameraStream) {

        cameraStream.getTracks().forEach(function (track) {
            track.stop();
        });

        cameraStream = null;

    }

    if (webcamPreview) {
        webcamPreview.srcObject = null;
    }

    if (cameraPreviewCard) {
        cameraPreviewCard.hidden = true;
    }

    // Stop microphone.
    // Discard audio when the student takes a break or logs out.

    stopAudioMonitoring({
        discardRecording: breakMode
    });

    if (monitoringStatus) {

        monitoringStatus.textContent = breakMode
            ? "Monitoring Paused — Break Time"
            : "Session Ended";

    }

    if (monitoringMessage) {

        monitoringMessage.textContent = breakMode
            ? "Your camera and microphone are paused. Start Monitoring when ready."
            : "Your study session has ended. Your camera and microphone are now turned off.";

    }

    if (monitoringDot) {
        monitoringDot.style.backgroundColor = "#a6aaa6";
    }

    if (startMonitoringBtn) {
        startMonitoringBtn.disabled = false;
    }

    if (stopMonitoringBtn) {
        stopMonitoringBtn.disabled = true;
    }

    console.log(
        breakMode
            ? "Monitoring paused for student break."
            : "SageSpace monitoring stopped."
    );

}


/* =====================================================
   24. DEEPFACE EMOTION ANALYSIS
===================================================== */

async function analyzeEmotionFrame() {

    if (!emotionMonitoring || !cameraStream) {
        return;
    }

    if (analysisInProgress) {
        return;
    }

    if (webcamPreview.readyState < 2) {

        analysisTimer =
            setTimeout(analyzeEmotionFrame, 1000);

        return;

    }

    analysisInProgress = true;
    console.log("FACIAL ANALYSIS FUNCTION STARTED");
    console.log("FACIAL FUNCTION RUNNING");

    try {
        console.log("CAMERA RESOLUTION:", 
            webcamPreview.videoWidth,
            "x",
            webcamPreview.videoHeight
    );
        console.log("CAMERA WIDTH:", webcamPreview.videoWidth);
console.log("CAMERA HEIGHT:", webcamPreview.videoHeight);
console.log("VIDEO READY STATE:", webcamPreview.readyState);

        const canvas =
            document.createElement("canvas");

        const scale = Math.min(
            1,
            960 / webcamPreview.videoWidth
        );

        canvas.width =
            Math.round(webcamPreview.videoWidth * scale);

        canvas.height =
            Math.round(webcamPreview.videoHeight * scale);

        const context =
            canvas.getContext("2d");

        context.drawImage(
            webcamPreview,
            0,
            0,
            canvas.width,
            canvas.height
        );

        const imageData =
            canvas.toDataURL("image/jpeg", 0.85);

        console.log("SENDING FRAME TO DEEPFACE");
        console.log("FETCH TARGET:", AI_BACKEND_URL);

        const response = await fetch(AI_BACKEND_URL, {
    method: "POST",
    headers: {
        "Content-Type": "application/json"
    },
    body: JSON.stringify({ image: imageData })
});
console.log("EMOTION RESPONSE RECEIVED:", response.status);
console.log("EMOTION RESPONSE DATA:", await response.clone().json());
console.log("EMOTION RESPONSE URL:", response.url);
        if (!response.ok) {
            throw new Error("Emotion analysis request failed.");
        }

        const result =
            await response.json();

        // Do not update history if monitoring was stopped
        // while the request was processing.

        if (!emotionMonitoring) {
            return;
        }

       if (result.success) {

    const emotion = result.emotion.toLowerCase();
const confidence = Number(result.confidence || 0);
    
    console.log("LATEST DETECTED EMOTION:", emotion);
    console.log("EMOTION CONFIDENCE:", confidence);
    console.log("ALL EMOTION SCORES:", result.all_emotions);

    saveEmotionObservation(emotion, confidence);

    facialEmotionHistory.push({

        emotion: emotion,
        confidence: confidence,
        timestamp: new Date().toISOString()

    });
            window.facialEmotionHistory =
                facialEmotionHistory;

            updateFacialSummary();
            updateStudyInsights();

            const recentObservations =
    facialEmotionHistory.slice(-5);

const emotionCounts = {};

recentObservations.forEach(observation => {

    emotionCounts[observation.emotion] =
        (emotionCounts[observation.emotion] || 0) + 1;

});

const mostFrequentEmotion =
    Object.entries(emotionCounts)
        .sort((a, b) => b[1] - a[1])[0][0];

emotionResult.textContent =
    "Your recent facial expression pattern suggests: " +
    mostFrequentEmotion.charAt(0).toUpperCase() +
    mostFrequentEmotion.slice(1);

            console.log(
                "Facial Emotion History:",
                facialEmotionHistory
            );

        } else {

    // Skip unsuccessful frames without interrupting monitoring.
    console.log("Frame skipped: unable to analyse.");

}

    } catch (error) {

        console.error(
            "DeepFace connection error:",
            error
        );

        // Log technical errors without displaying them to the student.

    } finally {

        analysisInProgress = false;

        if (emotionMonitoring) {

            analysisTimer =
                setTimeout(analyzeEmotionFrame, 1000);

        }

    }

}


/* =====================================================
   25. FACIAL OBSERVATION WINDOW
===================================================== */

function analyseFacialObservationWindow() {

    const currentTime = Date.now();

    const recentObservations =
        facialEmotionHistory.filter(observation => {

            const observationTime =
                new Date(observation.timestamp).getTime();

            return currentTime - observationTime
                <= OBSERVATION_WINDOW;

        });

    const emotionCounts = {};

    recentObservations.forEach(observation => {

        const emotion = observation.emotion;

        emotionCounts[emotion] =
            (emotionCounts[emotion] || 0) + 1;

    });

    console.log(
        "Two-minute facial observation:",
        emotionCounts
    );

    return emotionCounts;

}


/* =====================================================
   26. UPDATE FACIAL SUMMARY
===================================================== */

function updateFacialSummary() {

    const emotionCounts =
        analyseFacialObservationWindow();

    const totalObservations =
        Object.values(emotionCounts).reduce(
            (total, count) => total + count,
            0
        );

    if (totalObservations === 0) {

        facialSummary.textContent =
            "Getting your study session ready...";

        return;

    }

    const tensionCount =
        (emotionCounts.sad || 0) +
        (emotionCounts.angry || 0) +
        (emotionCounts.fear || 0) +
        (emotionCounts.disgust || 0);

    const positiveCount =
        emotionCounts.happy || 0;

    const tensionRatio =
        tensionCount / totalObservations;

    // Show reminder after at least five observations
    // when possible tension indicators reach 40%.

    if (
        totalObservations >= 5 &&
        tensionRatio >= 0.4
    ) {
        showStressReminder();
    }

    const positiveRatio =
        positiveCount / totalObservations;

    let message = "";

    if (tensionRatio >= 0.4) {

        message =
            "You might be feeling a little stressed. " +
            "Studying can sometimes feel overwhelming. " +
            "Consider taking a short break and relaxing for a moment.";

    } else if (positiveRatio >= 0.4) {

        message =
            "You seem to be in a positive mood. " +
            "Keep going at a comfortable pace and remember to take breaks.";

    } else {

        message =
            "How are you feeling today? " +
            "Remember to check in with yourself and take a break when needed.";

    }

    facialSummary.textContent = message;

}


/* =====================================================
   27. MICROPHONE MONITORING
===================================================== */



async function saveAudioObservation(soundLevel) {

    if (!currentStudent) {
        console.warn("No logged-in student. Audio not saved.");
        return;
    }

    try {
        await addDoc(collection(db, "audio_observations"), {
            studentId: currentStudent.uid,
            soundLevel: Number(soundLevel),
            observedAt: new Date().toISOString(),
            createdAt: serverTimestamp()
        });

        console.log("Audio observation saved:", soundLevel);

    } catch (error) {
        console.error("Firestore audio storage error:", error);
    }
}

async function startAudioMonitoring() {
    try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            throw new Error("Microphone access is unavailable.");
        }

        audioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        audioMonitoring = true;

        if (audioStatus) audioStatus.textContent = "Sound Monitoring Active";
        if (audioMessage) {
            audioMessage.textContent =
                "Monitoring ambient sound intensity during your study session.";
        }

        async function recordNextAudioClip() {
            if (!audioMonitoring || !audioStream) return;

            const recorder = new MediaRecorder(audioStream);
            const audioChunks = [];

            audioRecorder = recorder;

            recorder.ondataavailable = function (event) {
                if (event.data && event.data.size > 0) {
                    audioChunks.push(event.data);
                }
            };

            recorder.onstop = async function () {
                if (audioRecorder === recorder) {
                    audioRecorder = null;
                }

                if (!audioMonitoring) return;

                const audioBlob = new Blob(audioChunks, {
                    type: recorder.mimeType || "audio/webm"
                });

                if (audioBlob.size === 0) {
                    setTimeout(recordNextAudioClip, 250);
                    return;
                }

                try {
                    const formData = new FormData();
                    formData.append("audio", audioBlob, "sound-recording.webm");

                    const response = await fetch(AI_VOICE_URL, {
                        method: "POST",
                        body: formData
                    });

                    if (!response.ok) {
                        throw new Error("Sound analysis failed.");
                    }

                    const result = await response.json();

                    if (!result.success) {
                        throw new Error(result.message || "Sound analysis failed.");
                    }

                    const sound = result.sound_analysis;
                    audioHistory.push({
    soundLevel: Number(sound.estimated_sound_level_dbfs),
    timestamp: new Date().toISOString()
});
await saveAudioObservation(
    sound.estimated_sound_level_dbfs
);

// Keep only the latest 100 observations
if (audioHistory.length > 100) {
    audioHistory.shift();
}

console.log("Audio History:", audioHistory);
updateStudyInsights();
console.log("AUDIO FIRESTORE SAVE TEST:", sound.estimated_sound_level_dbfs);
                    console.log("Sound intensity result:", sound);

                    if (audioStatus) {
                        audioStatus.textContent = "Sound Monitoring Active";
                    }

                    const soundLevel = Number(sound.estimated_sound_level_dbfs);

if (!Number.isFinite(soundLevel)) {
    throw new Error("Invalid sound level received.");
}

let classification;

if (soundLevel < -50) {
    classification = "Quiet & Peaceful Study Environment";
} else if (soundLevel <= -30) {
    classification = "Balanced & Comfortable for Concentration";
} else {
    classification = "High Background Noise";
}

const classificationElement =
    document.getElementById("soundClassification");

if (classificationElement) {
    classificationElement.textContent = classification;
}
if (classification === "High Background Noise") {
    if (highNoiseStartTime === null) {
        highNoiseStartTime = Date.now();
        highNoiseAlertShown = false;
    }

    if (
        Date.now() - highNoiseStartTime >= 5000 &&
        !highNoiseAlertShown
    ) {
        highNoiseAlertShown = true;
        console.log("HIGH NOISE ALERT TRIGGERED");
console.log("Popup element:", highNoiseReminderModal);

showHighNoiseReminder();

if (audioStatus) {
    audioStatus.textContent = "Sound Monitoring Active";
}

    }
} else {
    highNoiseStartTime = null;
    highNoiseAlertShown = false;

    if (audioStatus) {
        audioStatus.textContent = "Sound Monitoring Active";
    }
}

if (audioMessage) {
    audioMessage.textContent = `${soundLevel.toFixed(2)} dBFS`;
}

                } catch (error) {
                    console.error("Sound monitoring error:", error);

                    if (audioMessage) {
                        audioMessage.textContent =
                            "Unable to analyse the current sound recording.";
                    }
                }

                if (audioMonitoring) {
                    setTimeout(recordNextAudioClip, 250);
                }
            };

            recorder.start();

            setTimeout(function () {
                if (
                    audioMonitoring &&
                    audioRecorder === recorder &&
                    recorder.state === "recording"
                ) {
                    recorder.stop();
                }
            }, 5000);
        }

        recordNextAudioClip();

        console.log("Continuous sound monitoring started.");

    } catch (error) {
        console.error("Microphone error:", error);

        if (audioStatus) audioStatus.textContent = "Microphone Not Started";

        if (audioMessage) {
            audioMessage.textContent =
                "Please allow microphone access in your browser settings.";
        }
    }
}

/* =====================================================
   28. STOP MICROPHONE MONITORING
===================================================== */

function stopAudioMonitoring({ discardRecording = false } = {}) {

    audioMonitoring = false;

    if (discardRecording) {

        discardNextAudioRecording = true;
        audioChunks = [];

    }

    if (
        audioRecorder &&
        audioRecorder.state !== "inactive"
    ) {

        audioRecorder.stop();

    }

    if (audioStream) {

        audioStream.getTracks().forEach(track => {
            track.stop();
        });

        audioStream = null;

    }

    if (audioStatus) {

        audioStatus.textContent = discardRecording
            ? "Microphone Monitoring Paused"
            : "Microphone Monitoring Stopped";

    }

    if (audioMessage) {

        audioMessage.textContent = discardRecording
            ? "Microphone monitoring is paused during your break."
            : "Audio monitoring has ended.";

    }

    console.log("Microphone monitoring stopped.");

}


/* =====================================================
   END OF SAGESPACE JAVASCRIPT
===================================================== */

console.log(
    "SageSpace dashboard and authentication scripts loaded."
);


/* =========================================
   ENVIRONMENTAL DATA MONITORING
========================================= */

async function loadEnvironmentalData() {
    try {
        let response = await fetch(
            `${API_BASE_URL}/get-environmental-data`
        );

        if (response.status === 401) {
    if (!currentStudent) {
        throw new Error("No signed-in student found");
    }

            const token = await currentStudent.getIdToken(true);

            const activationResponse = await fetch(
                `${API_BASE_URL}/set-active-student`,
                {
                    method: "POST",
                    headers: {
                        "Authorization": "Bearer " + token,
                        "Content-Type": "application/json"
                    }
                }
            );

            const activationResult = await activationResponse.json();

            if (!activationResponse.ok || !activationResult.success) {
                throw new Error(
                    activationResult.message ||
                    "Student session activation failed"
                );
            }

            response = await fetch(
                `${API_BASE_URL}/get-environmental-data`
            );
        }

        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(
                result.message || "Unable to load readings"
            );
        }

        const data = result.data;
        await saveEnvironmentObservation(data);

        // DISPLAY LIVE SENSOR READINGS
        latestEnvironmentReadings = {
            temperature: Number(data.temperature),
            light: Number(data.light_intensity)
};

        document.getElementById("environmentTemperature").textContent =
            Number(data.temperature).toFixed(1) + " °C";

        document.getElementById("environmentHumidity").textContent =
            Number(data.humidity).toFixed(1) + " %";

        document.getElementById("environmentLight").textContent =
            Number(data.light_intensity).toFixed(1) + " lux";

        document.getElementById("environmentStatus").textContent =
            "Live readings";

        document.getElementById("temperatureStatus").textContent = "Live";
        document.getElementById("humidityStatus").textContent = "Live";
        document.getElementById("lightingStatus").textContent = "Live";


        // COMPARE READINGS WITH STUDENT PREFERENCES

        // COMPARE READINGS WITH STUDENT PREFERENCES

if (currentStudent) {
if (!environmentalPreferencesSaved) {
    return;
}
    const preferenceRef = doc(
        db,
        "students",
        currentStudent.uid,
        "preferences",
        "environmental"
    );

    const preferenceSnap = await getDoc(preferenceRef);

    const preferences = preferenceSnap.exists()
        ? preferenceSnap.data()
        : null;
        
    latestEnvironmentalPreferences = preferences;
    updateStudyInsights();

    const suitabilityElement =
        document.getElementById("environmentSuitability");

    if (preferences && environmentalPreferencesSaved) {

        const temperature = Number(data.temperature);
        const light = Number(data.light_intensity);

        checkEnvironmentalPreferences(
            temperature,
            light,
            preferences
        );

        if (suitabilityElement) {

            const temperatureSuitable =
                temperature >= Number(preferences.tempMin) &&
                temperature <= Number(preferences.tempMax);

            const lightingSuitable =
                light >= Number(preferences.lightMin) &&
                light <= Number(preferences.lightMax);

            suitabilityElement.textContent =
                temperatureSuitable && lightingSuitable
                    ? "Your environment matches your preferences."
                    : "Your environment does not fully match your preferences.";
        }
    }
}
        console.log("Environmental dashboard updated:", data);

    } catch (error) {

        console.error("Environmental data loading failed:", error);

        document.getElementById("environmentStatus").textContent =
            "Connection unavailable";
    }
}


// ======================================
// ENVIRONMENTAL NOTIFICATION POPUP
// ======================================

function showEnvironmentalNotification(title, message) {

    const popup = document.getElementById("environmentalNotification");

    document.getElementById("notificationTitle").textContent = title;

    document.getElementById("notificationMessage").textContent = message;

    popup.hidden = false;
}


// CLOSE NOTIFICATION POPUP

document.getElementById("closeEnvironmentalNotification")
    .addEventListener("click", function () {

        document.getElementById("environmentalNotification").hidden = true;

    });


// ======================================
// TRACK ENVIRONMENTAL NOTIFICATION STATUS
// ======================================


let environmentalPreferencesSaved = false;


// ======================================
// CHECK ENVIRONMENT AGAINST PREFERENCES
// ======================================

function checkEnvironmentalPreferences(temperature, light, preferences) {
    if (!environmentalPreferencesSaved) {
        return;
    }
    const alerts = [];

    // CHECK TEMPERATURE

    if (temperature > Number(preferences.tempMax)) {

        alerts.push("temperature-high");

    } else if (temperature < Number(preferences.tempMin)) {

        alerts.push("temperature-low");

    }


    // CHECK LIGHTING

    if (light > Number(preferences.lightMax)) {

        alerts.push("lighting-high");

    } else if (light < Number(preferences.lightMin)) {

        alerts.push("lighting-low");

    }


    // NO ENVIRONMENTAL MISMATCH

    if (alerts.length === 0) {

        currentEnvironmentalAlertKey = "";

        document.getElementById("environmentalNotification").hidden = true;

        return;
    }


    // IDENTIFY CURRENT ALERT CONDITION

    const alertKey = alerts.join("-");


    // PREVENT REPEATED NOTIFICATIONS

    if (alertKey === currentEnvironmentalAlertKey) {
        return;
    }

    currentEnvironmentalAlertKey = alertKey;


    // PREPARE NOTIFICATION MESSAGES

    const messages = [];

    if (alerts.includes("temperature-high")) {

        messages.push(
            "Your current room temperature is higher than your preferred range. Consider taking steps to make your study environment more comfortable."
        );

    }

    if (alerts.includes("temperature-low")) {

        messages.push(
            "Your current room temperature is below your preferred range. Consider making suitable adjustments to improve your study comfort."
        );

    }

    if (alerts.includes("lighting-high")) {

        messages.push(
            "Your current room lighting is brighter than your preferred level. Consider adjusting it to create a more comfortable study environment."
        );

    }

    if (alerts.includes("lighting-low")) {

        messages.push(
            "Your current room lighting is dimmer than your preferred level. Consider adjusting it to create a more comfortable study environment."
        );

    }


    // DISPLAY NOTIFICATION

    showEnvironmentalNotification(
        "Study Environment Notice",
        messages.join("\n\n")
    );
}
// ======================================
// SAVE ENVIRONMENTAL PREFERENCES
// ======================================
async function saveEnvironmentObservation(data) {
    if (!currentStudent) {
        console.warn("No logged-in student. Environment not saved.");
        return;
    }

    const now = Date.now();
    // Save one environment observation every 60 seconds.
    if (now - lastEnvironmentSavedAt < 60000) {
        return;
    }
    lastEnvironmentSavedAt = now;

    try {
        await addDoc(collection(db, "environment_observations"), {
            studentId: currentStudent.uid,
            temperature: Number(data.temperature),
            humidity: Number(data.humidity),
            lightIntensity: Number(data.light_intensity),
            observedAt: new Date().toISOString(),
            createdAt: serverTimestamp()
        });

        console.log("Environment observation saved successfully.");

    } catch (error) {
        console.error("Firestore environment storage error:", error);
    }
}
async function saveEnvironmentPreferences() {

    console.log("Save Preferences button clicked");

    if (!currentStudent) {
        alert("Please log in first.");
        return;
    }

    const temperature = document.getElementById("preferredTemperature").value;
    const lighting = document.getElementById("preferredLighting").value;

    const temperatureRanges = {
        cool: { min: 16, max: 20 },
        moderate: { min: 21, max: 25 },
        warm: { min: 26, max: 30 }
    };

    const lightingRanges = {
        dim: { min: 0, max: 200 },
        moderate: { min: 201, max: 500 },
        bright: { min: 501, max: 2000 }
    };

    try {

        const tempRange = temperatureRanges[temperature];
        const lightRange = lightingRanges[lighting];

        await setDoc(
            doc(db, "students", currentStudent.uid, "preferences", "environmental"),
            {
                temperatureCategory: temperature,
                lightingCategory: lighting,
                tempMin: tempRange.min,
                tempMax: tempRange.max,
                lightMin: lightRange.min,
                lightMax: lightRange.max,
                updatedAt: serverTimestamp()
            }
        );

        document.getElementById("preferenceMessage").textContent =
            "Preferences saved successfully!";

        console.log("Environmental preferences saved successfully.");
        environmentalPreferencesSaved = true;
        currentEnvironmentalAlertKey = "";
        document.getElementById("environmentalNotification").hidden = true;

    } catch (error) {

        console.error("Error saving environmental preferences:", error);

        document.getElementById("preferenceMessage").textContent =
            "Unable to save preferences.";

    }
}


// SAVE BUTTON EVENT LISTENER

const saveEnvironmentButton = document.getElementById("saveEnvironmentPreferences");

if (saveEnvironmentButton) {
    saveEnvironmentButton.addEventListener("click", saveEnvironmentPreferences);
}
// Clear saved message when preferences are changed

const temperaturePreference = document.getElementById("preferredTemperature");

if (temperaturePreference) {
    temperaturePreference.addEventListener("change", function () {
        console.log("Temperature preference changed.");
    });
}
const lightingPreference = document.getElementById("preferredLighting");

if (lightingPreference) {
    lightingPreference.addEventListener("change", function () {
        console.log("Lighting preference changed.");
    });
}

/* =====================================================
   WELLNESS CORNER - FOCUS TIMER
===================================================== */

let selectedFocusDuration = 25;
let focusTimeLeft = selectedFocusDuration * 60;
let focusInterval = null;
let focusMode = "focus";
let focusPaused = false;

const focusTimerDisplay =
    document.getElementById("focusTimer");

const focusDurationSelect =
    document.getElementById("focusDuration");

const focusModeDisplay =
    document.getElementById("focusMode");

const startFocusBtn =
    document.getElementById("startFocus");

const pauseFocusBtn =
    document.getElementById("pauseFocus");

const resetFocusBtn =
    document.getElementById("resetFocus");

    const resumeFocusBtn =
    document.getElementById("resumeFocus");


function updateFocusTimerDisplay() {

    const minutes = Math.floor(focusTimeLeft / 60);
    const seconds = focusTimeLeft % 60;

    focusTimerDisplay.textContent =
        `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;

}


function startFocusTimer() {

    if (focusInterval) return;

    focusPaused = false;

    focusInterval = setInterval(() => {

        focusTimeLeft--;

        updateFocusTimerDisplay();

        if (focusTimeLeft <= 0) {

            clearInterval(focusInterval);
            focusInterval = null;

            if (focusMode === "focus") {

                focusMode = "break";
                focusTimeLeft = 5 * 60;

                focusModeDisplay.textContent = "Break Time";

                alert(
                    "🎉 Focus session completed!\n\nGreat work! Time to take a 5-minute break."
                );

                updateFocusTimerDisplay();

                startFocusTimer();

            } else {

                focusMode = "focus";
                focusTimeLeft = selectedFocusDuration * 60;
                focusPaused = true;

                focusModeDisplay.textContent = "Focus Session";
                

                alert(
                    "🌿 Your break is over!\n\nYou're ready for another focus session. Press Resume when you're ready."
                );

                updateFocusTimerDisplay();

            }

        }

    }, 1000);

}


if (startFocusBtn) {

    startFocusBtn.addEventListener("click", async function () {

        // Start monitoring if it is not already active.

        if (!emotionMonitoring && !cameraStream) {
            await startMonitoringSession();
        }

        // Start the timer.

        startFocusTimer();

    });

}


if (pauseFocusBtn) {

    pauseFocusBtn.addEventListener("click", function () {

        clearInterval(focusInterval);
        focusInterval = null;
        focusPaused = true;

    });

}
// Resume the timer from the remaining time.

if (resumeFocusBtn) {

    resumeFocusBtn.addEventListener("click", function () {

        if (focusPaused && focusTimeLeft > 0) {
            startFocusTimer();
        }

    });

}


if (resetFocusBtn) {

    resetFocusBtn.addEventListener("click", function () {

        clearInterval(focusInterval);
        focusInterval = null;

        focusMode = "focus";
        selectedFocusDuration = Number(focusDurationSelect.value);
        focusTimeLeft = selectedFocusDuration * 60;
        focusPaused = false;

        focusModeDisplay.textContent = "Focus Session";

        updateFocusTimerDisplay();

    });

}
// Update timer when a different focus duration is selected.

if (focusDurationSelect) {

    focusDurationSelect.addEventListener("change", function () {

        if (focusMode !== "focus") return;

        const timerWasRunning = focusInterval !== null;

        clearInterval(focusInterval);
        focusInterval = null;

        selectedFocusDuration = Number(this.value);
        focusTimeLeft = selectedFocusDuration * 60;

        updateFocusTimerDisplay();

        if (timerWasRunning) {
            startFocusTimer();
        }

    });

}/* =====================================================
   WELLNESS CORNER - DAILY AFFIRMATIONS
===================================================== */

const affirmationText = document.getElementById("affirmationText");
const newAffirmationBtn = document.getElementById("newAffirmation");

const affirmations = [
    "You are capable of achieving wonderful things.",
    "Every small step you take brings you closer to your goals.",
    "You are allowed to learn at your own pace.",
    "Your progress matters, even when it feels slow.",
    "You are stronger than the challenges you face.",
    "Believe in yourself and the effort you put in.",
    "You deserve rest just as much as you deserve success.",
    "Mistakes are part of learning and growing.",
    "You have the ability to overcome today's challenges.",
    "Take things one step at a time. You are doing well.",
    "Your worth is not measured by your academic results.",
    "You can achieve great things through consistency."
];

// Select an affirmation based on the current date.
const dailyIndex =
    (today.getFullYear() * 10000 +
     (today.getMonth() + 1) * 100 +
     today.getDate()) % affirmations.length;
let currentAffirmationIndex = dailyIndex;

function displayAffirmation() {
    affirmationText.textContent =
        affirmations[currentAffirmationIndex];
}

// Display today's affirmation.
displayAffirmation();

// Show another affirmation when clicked.
if (newAffirmationBtn) {

    newAffirmationBtn.addEventListener("click", function () {

        let nextIndex;

        do {
            nextIndex = Math.floor(
                Math.random() * affirmations.length
            );
        } while (nextIndex === currentAffirmationIndex);

        currentAffirmationIndex = nextIndex;

        displayAffirmation();

    });

}
/* =====================================================
   WELLNESS CORNER - GUIDED BREATHING
===================================================== */

let breathingDuration = 60;
let breathingTimeLeft = 60;
let breathingInterval = null;
let breathingPhaseIndex = 0;

const breathingCircle =
    document.getElementById("breathingCircle");

const breathingInstruction =
    document.getElementById("breathingInstruction");

const breathingTimer =
    document.getElementById("breathingTimer");

const breathingOneMin =
    document.getElementById("breathingOneMin");

const breathingTwoMin =
    document.getElementById("breathingTwoMin");

const startBreathingBtn =
    document.getElementById("startBreathing");

const breathingPhases = [
    { name: "Inhale", duration: 4 },
    { name: "Hold", duration: 2 },
    { name: "Exhale", duration: 4 }
];

function updateBreathingDisplay() {

    const minutes = Math.floor(breathingTimeLeft / 60);
    const seconds = breathingTimeLeft % 60;

    breathingTimer.textContent =
        `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;

}

function stopBreathing() {

    clearInterval(breathingInterval);
    breathingInterval = null;

    breathingCircle.classList.remove("is-breathing");

    breathingInstruction.textContent = "Completed!";

    startBreathingBtn.textContent = "Start Again";

}

function startBreathing() {

    if (breathingInterval) return;

    if (breathingTimeLeft <= 0) {
        breathingTimeLeft = breathingDuration;
        breathingPhaseIndex = 0;
    }

    breathingCircle.classList.add("is-breathing");

    startBreathingBtn.textContent = "Breathing...";

    let phaseTimeLeft =
        breathingPhases[breathingPhaseIndex].duration;

    breathingInstruction.textContent =
        breathingPhases[breathingPhaseIndex].name;

    breathingInterval = setInterval(() => {

        breathingTimeLeft--;
        phaseTimeLeft--;

        updateBreathingDisplay();

        if (breathingTimeLeft <= 0) {
            stopBreathing();
            return;
        }

        if (phaseTimeLeft <= 0) {

            breathingPhaseIndex =
                (breathingPhaseIndex + 1) % breathingPhases.length;

            phaseTimeLeft =
                breathingPhases[breathingPhaseIndex].duration;

            breathingInstruction.textContent =
                breathingPhases[breathingPhaseIndex].name;

        }

    }, 1000);

}


// Select 1-minute session.
if (breathingOneMin) {

    breathingOneMin.addEventListener("click", function () {

        clearInterval(breathingInterval);
        breathingInterval = null;

        breathingDuration = 60;
        breathingTimeLeft = 60;
        breathingPhaseIndex = 0;

        breathingCircle.classList.remove("is-breathing");
        breathingInstruction.textContent = "Ready?";
        startBreathingBtn.textContent = "Start Breathing";

        updateBreathingDisplay();

    });

}


// Select 2-minute session.
if (breathingTwoMin) {

    breathingTwoMin.addEventListener("click", function () {

        clearInterval(breathingInterval);
        breathingInterval = null;

        breathingDuration = 120;
        breathingTimeLeft = 120;
        breathingPhaseIndex = 0;

        breathingCircle.classList.remove("is-breathing");
        breathingInstruction.textContent = "Ready?";
        startBreathingBtn.textContent = "Start Breathing";

        updateBreathingDisplay();

    });

}


// Start breathing exercise.
if (startBreathingBtn) {

    startBreathingBtn.addEventListener("click", startBreathing);

}


updateBreathingDisplay();