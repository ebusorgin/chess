

// Base32 alphabet (RFC 4648)
const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

// Function to encode a buffer to Base32
export function base32Encode(buffer: Buffer): string {
    let bits = 0;
    let value = 0;
    let output = '';

    for (let i = 0; i < buffer.length; i++) {
        value = (value << 8) | buffer[i]; // Add byte to value
        bits += 8;

        while (bits >= 5) {
            output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31]; // Extract 5 bits
            bits -= 5;
        }
    }

    if (bits > 0) {
        output += BASE32_ALPHABET[(value << (5 - bits)) & 31]; // Handle remaining bits
    }

    return output;
}

const BASE62_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

// Function to encode a buffer to Base62
export function base62Encode(buffer: Buffer): string {
    let value = BigInt(0);
    for (let i = 0; i < buffer.length; i++) {
        value = (value << BigInt(8)) | BigInt(buffer[i]);  // Combine bytes into a single bigint
    }

    const base = BigInt(62);
    let output = '';
    while (value > 0) {
        output = BASE62_ALPHABET[Number(value % base)] + output;
        value = value / base;
    }

    return output || '0'; // Handle the case where the value is 0
}

// Function to decode a Base62 string into a buffer
export function base62Decode(encoded: string): Buffer {
    // Create a map of characters to their corresponding Base62 values (0 to 61)
    const charToValue = Object.fromEntries(
        [...BASE62_ALPHABET].map((char, index) => [char, BigInt(index)])
    );

    let value = BigInt(0);

    // Process each character of the Base62 encoded string
    for (let i = 0; i < encoded.length; i++) {
        const char = encoded[i];
        value = value * BigInt(62) + charToValue[char];
    }

    // Convert the resulting big integer into a buffer
    const buffer = Buffer.alloc((value.toString(2).length + 7) / 8); // Calculate the buffer size
    let index = buffer.length;

    // Fill the buffer with bytes from the big integer
    while (value > 0) {
        index--;
        buffer[index] = Number(value % BigInt(256)); // Take the least significant byte
        value = value / BigInt(256); // Shift right by 8 bits
    }

    return buffer;
}