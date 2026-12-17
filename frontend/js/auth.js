"use strict";

document.addEventListener("DOMContentLoaded", () => {
    const registerForm = document.getElementById("registerForm");
    const registerMessage = document.getElementById("registerMessage");
    const registerButton = document.getElementById("registerButton");

    const resendSection = document.getElementById("resendVerification");
    const resendButton = document.getElementById("resendVerificationButton");

    // Display feedback to the user
    const showMessage = (message, type = "") => {
        registerMessage.textContent = message;
        registerMessage.classList.remove("success", "error");

        if (type) {
            registerMessage.classList.add(type);
        }
    };

    // Show or hide the resend verification section
    const showResendSection = () => {
        if (resendSection) {
            resendSection.hidden = false;
        }
    };

    // Password visibility toggles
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

    // Handle invalid or expired verification links
    const params = new URLSearchParams(window.location.search);

    if (params.get("verification") === "invalid") {
        showMessage(
            "This verification link is invalid or has expired. Request a new one below.",
            "error"
        );

        showResendSection();
    }

    // Register a new account
    if (registerForm) {
        registerForm.addEventListener("submit", async (event) => {
            event.preventDefault();

            const fullName = document.getElementById("fullName").value.trim();
            const email = document.getElementById("email").value.trim();
            const password = document.getElementById("password").value;
            const confirmPassword =
                document.getElementById("confirmPassword").value;

            const emailPattern = /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/;

            if (fullName.length < 2 || fullName.length > 80) {
                showMessage(
                    "Your name must be between 2 and 80 characters.",
                    "error"
                );
                return;
            }

            if (!emailPattern.test(email)) {
                showMessage("Please enter a valid email address.", "error");
                return;
            }

            if (password.length < 8) {
                showMessage(
                    "Your password must contain at least 8 characters.",
                    "error"
                );
                return;
            }

            if (new TextEncoder().encode(password).length > 72) {
                showMessage(
                    "Your password is too long. Please use a shorter password.",
                    "error"
                );
                return;
            }

            if (password !== confirmPassword) {
                showMessage("Your passwords do not match.", "error");
                return;
            }

            registerButton.disabled = true;
            registerButton.textContent = "Creating account...";

            try {
                const response = await fetch("/api/auth/register", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    credentials: "same-origin",
                    body: JSON.stringify({
                        fullName,
                        email,
                        password
                    })
                });

                const data = await response.json().catch(() => ({}));

                if (response.ok) {
                    showMessage(
                        "Your account has been created. Please check your email and click the verification link before logging in.",
                        "success"
                    );

                    showResendSection();
                } else if (response.status === 503) {
                    // The backend created the account but could not send the email
                    showMessage(
                        data.message ||
                        "Your account was created, but the verification email could not be sent. Please request another one.",
                        "error"
                    );

                    showResendSection();
                } else {
                    showMessage(
                        data.message || "Registration failed. Please try again.",
                        "error"
                    );
                }
            } catch (error) {
                console.error("Registration error:", error);

                showMessage(
                    "Unable to connect to the server. Please try again.",
                    "error"
                );
            } finally {
                registerButton.disabled = false;
                registerButton.textContent = "Create Account";
            }
        });
    }

    // Resend the verification email
    if (resendButton) {
        resendButton.addEventListener("click", async () => {
            const email = document.getElementById("email").value.trim();

            if (!email) {
                showMessage(
                    "Please enter your email address first.",
                    "error"
                );
                return;
            }

            resendButton.disabled = true;
            resendButton.textContent = "Sending...";

            try {
                const response = await fetch(
                    "/api/auth/resend-verification",
                    {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json"
                        },
                        credentials: "same-origin",
                        body: JSON.stringify({ email })
                    }
                );

                const data = await response.json().catch(() => ({}));

                showMessage(
                    data.message ||
                    "If an unverified account exists for this email, a verification link will be sent.",
                    response.ok ? "success" : "error"
                );
            } catch (error) {
                console.error("Resend verification error:", error);

                showMessage(
                    "Unable to send the verification email. Please try again.",
                    "error"
                );
            } finally {
                resendButton.disabled = false;
                resendButton.textContent = "Resend verification email";
            }
        });
    }
});