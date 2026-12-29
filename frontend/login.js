// Get login and signup elements
const loginBox = document.querySelector(".login-box");
const signupBox = document.querySelector(".signup-box");

const showSignup = document.getElementById("showSignup");
const showLogin = document.getElementById("showLogin");

// Open Signup form
showSignup.addEventListener("click", function(event) {
    event.preventDefault();

    loginBox.style.display = "none";
    signupBox.style.display = "block";
});

// Open Login form
showLogin.addEventListener("click", function(event) {
    event.preventDefault();

    signupBox.style.display = "none";
    loginBox.style.display = "block";
});