"use strict";

document.addEventListener("DOMContentLoaded", () => {

    const userName = document.getElementById("userName");
    const welcomeName = document.getElementById("welcomeName");
    const userAvatar = document.getElementById("userAvatar");
    const logoutButton = document.getElementById("logoutButton");


    // Retrieve the currently authenticated user
    const loadUserProfile = async () => {

        try {

            const response = await fetch("/api/auth/me", {
                method: "GET",
                credentials: "same-origin"
            });

            if (!response.ok) {
                window.location.replace("/login.html");
                return;
            }

            const data = await response.json();

            // Redirect users who do not have an active session
            if (!data.authenticated || !data.user) {
                window.location.replace("/login.html");
                return;
            }

            // Retrieve the user's information
            const fullName = data.user.fullName || "User";

            const firstName = fullName.trim().split(/\s+/)[0];

            // Update dashboard profile
            userName.textContent = fullName;
            welcomeName.textContent = firstName;

            // Update avatar with the user's initial
            userAvatar.textContent = firstName.charAt(0).toUpperCase();

        } catch (error) {

            console.error("Dashboard authentication error:", error);

            window.location.replace("/login.html");

        }

    };


    // Handle logout
    if (logoutButton) {

        logoutButton.addEventListener("click", async () => {

            logoutButton.disabled = true;

            try {

                const response = await fetch("/api/auth/logout", {
                    method: "POST",
                    credentials: "same-origin"
                });

                if (!response.ok) {
                    throw new Error("Logout request failed.");
                }

                window.location.replace("/login.html");

            } catch (error) {

                console.error("Logout error:", error);

                alert("Unable to log out. Please try again.");

                logoutButton.disabled = false;

            }

        });

    }


    // Initialise dashboard
    loadUserProfile();

});