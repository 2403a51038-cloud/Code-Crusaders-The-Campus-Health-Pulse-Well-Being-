const API = "http://127.0.0.1:5000";

// STUDENT FUNCTIONS
async function checkin(){
    let pulse = document.getElementById('pulse');
    let result = document.getElementById('result');
    if(!pulse || !result) {
        console.error('checkin: Missing elements');
        return;
    }
    let r = await fetch(API+"/checkin", {
        method:"POST",
        headers:{
            "Content-Type":"application/json",
            "Authorization":"Bearer "+localStorage.getItem("token")
        },
        body:JSON.stringify({pulse: parseInt(pulse.value)})
    });
    let d = await r.json();
    result.innerHTML = `Pulse:${d.pulse}<br>Mood:${d.mood}<br>Risk:${d.risk}`;
}

async function panic(){
    await fetch(API+"/panic", {
        method:"POST",
        headers:{"Authorization":"Bearer "+localStorage.getItem("token")}
    });
    alert("Emergency Sent");
}

async function sendMsg(){
    let chatmsg = document.getElementById('chatmsg');
    if(!chatmsg) {
        console.error('sendMsg: Missing chatmsg element');
        return;
    }
    await fetch(API+"/chat", {
        method:"POST",
        headers:{
            "Content-Type":"application/json",
            "Authorization":"Bearer "+localStorage.getItem("token")
        },
        body:JSON.stringify({message: chatmsg.value})
    });
    chatmsg.value = '';
    loadChat();
}

async function loadChat(){
    let chatBox = document.getElementById('chatBox');
    if(!chatBox) {
        console.error('loadChat: Missing chatBox element');
        return;
    }
    let r = await fetch(API+"/chat", {
        headers:{"Authorization":"Bearer "+localStorage.getItem("token")}
    });
    let d = await r.json();
    chatBox.innerHTML = d.map(x => "<p>" + x.message + "</p>").join("");
}

async function book(){
    await fetch(API+"/appointment", {
        method:"POST",
        headers:{"Authorization":"Bearer "+localStorage.getItem("token")}
    });
    alert("Appointment booked");
}

async function loadSpaces(){
    let spaces = document.getElementById('spaces');
    if(!spaces) {
        console.error('loadSpaces: Missing spaces element');
        return;
    }
    let r = await fetch(API+"/safe-spaces", {
        headers:{"Authorization":"Bearer "+localStorage.getItem("token")}
    });
    let d = await r.json();
    spaces.innerHTML = d.map(x => "<li>" + x.name + "</li>").join("");
}

// COUNSELOR FUNCTIONS
async function loadHighRisk(){
    let highRisk = document.getElementById('highRisk');
    if(!highRisk) {
        console.error('loadHighRisk: Missing highRisk element');
        return;
    }
    let r = await fetch(API+"/counselor/high-risk", {headers:{"Authorization":"Bearer "+localStorage.getItem("token")}});
    let d = await r.json();
    highRisk.innerHTML = d.map(x=>`<p>${x.risk} | ${x.pulse}</p>`).join("");
}

async function loadEmergency(){
    let emergencyBox = document.getElementById('emergencyBox');
    if(!emergencyBox) {
        console.error('loadEmergency: Missing emergencyBox element');
        return;
    }
    let r = await fetch(API+"/counselor/emergencies", {headers:{"Authorization":"Bearer "+localStorage.getItem("token")}});
    let d = await r.json();
    emergencyBox.innerHTML = d.map(x=>`<p>Emergency</p>`).join("");
}

async function loadAllMoods(){
    let allMoods = document.getElementById('allMoods');
    if(!allMoods) {
        console.error('loadAllMoods: Missing allMoods element');
        return;
    }
    let r = await fetch(API+"/counselor/all-moods", {headers:{"Authorization":"Bearer "+localStorage.getItem("token")}});
    let d = await r.json();
    allMoods.innerHTML = d.map(x=>`<p>${x.mood} | ${x.risk}</p>`).join("");
}

async function loadAdminChat(){
    let adminChat = document.getElementById('adminChat');
    if(!adminChat) {
        console.error('loadAdminChat: Missing adminChat element');
        return;
    }
    const token = localStorage.getItem("token");
    if(!token) return;
    let r = await fetch(API+"/chat", {headers:{"Authorization":"Bearer "+token}});
    let d = await r.json();
    adminChat.innerHTML = d.map(x=>`<p>${x.message}</p>`).join("");
}

// GENERAL FUNCTIONS
function logout(){
    localStorage.clear();
    updateDisplay();
}

function logoutCounselor(){
    logout();
}

function showPage(pageId) {
    // hide all possible pages
    ['main', 'dashboard', 'counselor-dashboard', 'student-login', 'student-register', 'counselor-login', 'counselor-register'].forEach(id => {
        let el = document.getElementById(id);
        if(el) el.style.display = 'none';
    });
    // show the page
    let targetPage = document.getElementById(pageId);
    if(targetPage) {
        targetPage.style.display = 'block';
    } else {
        console.error('showPage: Page not found:', pageId);
    }
}

async function updateDisplay() {
    const token = localStorage.getItem("token");
    console.log('updateDisplay called, token:', token ? 'exists' : 'missing');
    if(token){
        try {
            let r = await fetch(API+"/me", {headers:{"Authorization":"Bearer "+token}});
            console.log('Response status:', r.status);
            
            if(!r.ok) {
                throw new Error('API responded with status ' + r.status);
            }
            
            let d = await r.json();
            console.log('User data:', d);
            
            if(d.role === "student"){
                console.log('Showing student dashboard');
                showPage('dashboard');
                try {
                    loadChat();
                    setInterval(loadChat, 2000);
                } catch(e) {
                    console.error('Error loading chat:', e);
                }
            } else if(d.role === "counselor"){
                console.log('Showing counselor dashboard');
                showPage('counselor-dashboard');
                try {
                    loadAdminChat();
                    setInterval(loadAdminChat, 2000);
                } catch(e) {
                    console.error('Error loading admin chat:', e);
                }
            } else {
                console.error('Unknown role:', d.role);
                showPage('main');
            }
        } catch(e) {
            console.error('Error in updateDisplay:', e);
            localStorage.clear();
            showPage('main');
        }
    } else {
        console.log('No token, showing main');
        showPage('main');
    }
}

// AUTH FUNCTIONS
async function loginStudent(){
    console.log('loginStudent called');
    let r = await fetch(API+"/login", {
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({email:document.getElementById('student-login-email').value,password:document.getElementById('student-login-password').value})
    });
    let d = await r.json();
    console.log('Login response:', d);
    if(d.token){
        localStorage.setItem("token", d.token);
        console.log('Token set, calling updateDisplay');
        await updateDisplay();
    } else {
        document.getElementById('student-login-msg').innerText = "Login failed: " + (d.message || d.msg || 'Unknown error');
    }
}

async function loginCounselor(){
    console.log('loginCounselor called');
    let r = await fetch(API+"/login", {
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({email:document.getElementById('counselor-login-email').value,password:document.getElementById('counselor-login-password').value})
    });
    let d = await r.json();
    console.log('Login response:', d);
    if(d.token){
        localStorage.setItem("token", d.token);
        console.log('Token set, calling updateDisplay');
        await updateDisplay();
    } else {
        document.getElementById('counselor-login-msg').innerText = "Login failed: " + (d.msg || d.message || 'Unknown error');
    }
}

async function registerStudent(){
    let r = await fetch(API+"/register", {
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({email:document.getElementById('student-register-email').value,password:document.getElementById('student-register-password').value, role:"student"})
    });
    let d = await r.json();
    document.getElementById('student-register-msg').innerText = d.msg;
}

async function registerCounselor(){
    let r = await fetch(API+"/register", {
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({email:document.getElementById('counselor-register-email').value,password:document.getElementById('counselor-register-password').value, role:"counselor"})
    });
    let d = await r.json();
    document.getElementById('counselor-register-msg').innerText = d.msg;
}

window.onload = updateDisplay;