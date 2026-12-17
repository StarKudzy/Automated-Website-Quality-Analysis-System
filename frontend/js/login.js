"use strict";

document.addEventListener("DOMContentLoaded", () => {

    const loginForm = document.getElementById("loginForm");
    const loginMessage = document.getElementById("loginMessage");
    const loginButton = document.getElementById("loginButton");

    // Display feedback messages
    const showMessage = (message, type = "") => {
        loginMessage.textContent = message;

        loginMessage.classList.remove("success", "error");

        if (type) {
            loginMessage.classList.add(type);
        }
    };


    // Check whether the user has just verified their email
    const params = new URLSearchParams(window.location.search);

    if (params.get("verified") === "1") {
        showMessage(
            "Your email has been successfully verified! You can now log in.",
            "success"
        );
    }


    // Password visibility toggle
    document.querySelectorAll("[data-password-toggle]").forEach((button) => {

        button.addEventListener("click", () => {

            const inputId = button.dataset.passwordToggle;
            const passwordInput = document.getElementById(inputId);

            if (!passwordInput) return;

            passwordInput.type =
                passwordInput.type === "password" ? "text" : "password";

            const icon = button.querySelector("[data-lucide]");

            if (icon) {
                icon.setAttribute(
                    "data-lucide",
                    passwordInput.type === "password" ? "eye" : "eye-off"
                );

                if (window.lucide) {
                    window.lucide.createIcons();
                }
            }

        });

    });


    // Handle login form submission
    if (loginForm) {

        loginForm.addEventListener("submit", async (event) => {

            event.preventDefault();

            const email = document.getElementById("email").value.trim();
            const password = document.getElementById("password").value;

            if (!email || !password) {
                showMessage(
                    "Please enter your email address and password.",
                    "error"
                );
                return;
            }

            loginButton.disabled = true;
            loginButton.textContent = "Logging in...";

            try {

                const response = await fetch("/api/auth/login", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    credentials: "same-origin",
                    body: JSON.stringify({
                        email,
                        password
                    })
                });

                const data = await response.json().catch(() => ({}));

                if (response.ok) {

                    showMessage(
                        "Login successful! Redirecting...",
                        "success"
                    );

                    setTimeout(() => {
                        window.location.href = "/dashboard.html";
                    }, 800);

                } else {

                    showMessage(
                        data.message || "Login failed. Please check your details.",
                        "error"
                    );

                }

            } catch (error) {

                console.error("Login error:", error);

                showMessage(
                    "Unable to connect to the server. Please try again.",
                    "error"
                );

            } finally {

                loginButton.disabled = false;
                loginButton.innerHTML =
                    '<span>Log In</span><i data-lucide="arrow-right"></i>';

                if (window.lucide) {
                    window.lucide.createIcons();
                }

            }

        });

    }

});