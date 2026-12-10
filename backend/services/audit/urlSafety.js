"use strict";

const dns = require("node:dns").promises;
const net = require("node:net");
const ipaddr = require("ipaddr.js");

// Only globally routable IP addresses are permitted
const isPublicIp = (address) => {

    try {

        if (!net.isIP(address)) {
            return false;
        }

        // Normalize IPv4-mapped IPv6 addresses
        const parsedAddress = ipaddr.process(address);

        // Reject private, reserved, loopback and special ranges
        return parsedAddress.range() === "unicast";

    } catch (error) {

        return false;

    }

};

// Validate a URL before allowing an assessment
const validateAuditUrl = async (input) => {

    // Check input type
    if (typeof input !== "string") {
        throw new Error("Please provide a valid website URL.");
    }

    const cleanInput = input.trim();

    // Prevent excessively long URLs
    if (!cleanInput || cleanInput.length > 2048) {
        throw new Error("The website URL is invalid or too long.");
    }

    let parsedUrl;

    try {

        parsedUrl = new URL(cleanInput);

    } catch (error) {

        throw new Error("Please enter a valid website URL.");

    }

    // Only allow HTTP and HTTPS
    if (
        parsedUrl.protocol !== "http:" &&
        parsedUrl.protocol !== "https:"
    ) {
        throw new Error("Only HTTP and HTTPS URLs are supported.");
    }

    // Reject URLs containing embedded credentials
    if (parsedUrl.username || parsedUrl.password) {
        throw new Error("URLs containing login credentials are not allowed.");
    }

    // Only permit standard web ports
    if (parsedUrl.port) {
        throw new Error("Only standard web ports 80 and 443 are allowed.");
    }

    // Normalize hostname
    const hostname = parsedUrl.hostname
        .toLowerCase()
        .replace(/^\[|\]$/g, "")
        .replace(/\.$/, "");

    if (!hostname) {
        throw new Error("The website hostname is missing.");
    }

    // Reject local and reserved hostnames
    const blockedHostnames = [
        "localhost",
        "local",
        "internal",
        "test",
        "invalid",
        "example",
        "home.arpa"
    ];

    const isBlockedHostname = blockedHostnames.some((suffix) => {
        return hostname === suffix ||
            hostname.endsWith(`.${suffix}`);
    });

    if (isBlockedHostname) {
        throw new Error("Local and reserved hostnames are not allowed.");
    }

    // Check whether the hostname is already an IP address
    if (net.isIP(hostname)) {

        if (!isPublicIp(hostname)) {
            throw new Error("Private or reserved IP addresses are not allowed.");
        }

        return {
            url: parsedUrl.toString(),
            hostname,
            addresses: [hostname]
        };

    }

    // Reject single-label hostnames commonly used internally
    if (!hostname.includes(".")) {
        throw new Error("Please provide a publicly accessible domain name.");
    }

    // Resolve the hostname using DNS
    let records;

    try {

        records = await dns.lookup(hostname, {
            all: true,
            verbatim: true
        });

    } catch (error) {

        throw new Error("The website hostname could not be resolved.");

    }

    if (!records || records.length === 0) {
        throw new Error("The website hostname has no valid IP addresses.");
    }

    // Reject the hostname if ANY resolved address is not public
    for (const record of records) {

        if (!isPublicIp(record.address)) {
            throw new Error(
                "The website resolves to a private or restricted IP address."
            );
        }

    }

    // Return validated information for the assessment engine
    return {
        url: parsedUrl.toString(),
        hostname,
        addresses: records.map((record) => record.address)
    };

};

// Export validation functions
module.exports = {
    validateAuditUrl,
    isPublicIp
};