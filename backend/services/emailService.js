"use strict";

const nodemailer = require("nodemailer");

// Escape user-provided text before inserting it into HTML.
const escapeHtml = (value) => {
    return String(value).replace(/[&<>"']/g, (character) => {
        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        };

        return entities[character];
    });
};

// Create Gmail SMTP transporter.
const createTransporter = () => {
    const emailUser = process.env.EMAIL_USER;
    const emailPassword = process.env.EMAIL_APP_PASSWORD;

    if (!emailUser || !emailPassword) {
        throw new Error("Email credentials are missing from .env");
    }

    return nodemailer.createTransport({
        service: "gmail",
        auth: {
            user: emailUser,
            pass: emailPassword
        }
    });
};

// Send email verification link.
const sendVerificationEmail = async ({
    to,
    fullName,
    token
}) => {
    const transporter = createTransporter();

    const baseUrl = process.env.APP_BASE_URL || "http://localhost:3000";

    const verificationUrl = new URL(
        "/api/auth/verify-email",
        baseUrl
    );

    verificationUrl.searchParams.set("token", token);

    const safeName = escapeHtml(fullName);

    const mailOptions = {
        from: `"LaunchReady QA" <${process.env.EMAIL_USER}>`,
        to,
        subject: "Verify your LaunchReady QA email address",

        text: `
Hello ${fullName},

Thank you for creating a LaunchReady QA account.

Please verify your email address by opening this link:

${verificationUrl.toString()}

This link expires in 30 minutes.

If you did not create this account, you can ignore this email.
        `,

        html: `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Verify your email</title>
</head>

<body style="margin:0;padding:30px;background:#faf8ff;font-family:Arial,sans-serif;">

    <div style="max-width:560px;margin:auto;background:#ffffff;border-radius:14px;padding:35px;">

        <h1 style="color:#6d28d9;font-size:25px;">
            LaunchReady QA
        </h1>

        <h2 style="color:#251b43;">
            Verify your email address
        </h2>

        <p style="color:#756c8e;line-height:1.7;">
            Hello ${safeName},
        </p>

        <p style="color:#756c8e;line-height:1.7;">
            Thank you for joining LaunchReady QA.
            Please verify your email address to activate your account.
        </p>

        <div style="margin:30px 0;">
            <a
                href="${verificationUrl.toString()}"
                style="display:inline-block;padding:15px 25px;background:linear-gradient(115deg,#6326e5,#a02be4,#ff784b);color:white;text-decoration:none;border-radius:9px;font-weight:bold;"
            >
                Verify Email Address
            </a>
        </div>

        <p style="color:#756c8e;font-size:13px;line-height:1.7;">
            This verification link expires in 30 minutes.
        </p>

        <p style="color:#756c8e;font-size:12px;line-height:1.7;">
            If the button does not work, copy this link into your browser:
            <br>
            ${verificationUrl.toString()}
        </p>

        <hr style="border:none;border-top:1px solid #ece7f5;margin:25px 0;">

        <p style="color:#998eae;font-size:12px;">
            If you did not create this account, you can ignore this email.
        </p>

    </div>

</body>
</html>
        `
    };

    return transporter.sendMail(mailOptions);
};

module.exports = {
    sendVerificationEmail
};