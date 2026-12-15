const CLOUDINARY_CLOUD_NAME = "s5fbg7fh";
const CLOUDINARY_UPLOAD_PRESET = "dg_products_upload";

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

const ALLOWED_IMAGE_TYPES = [
    "image/jpeg",
    "image/png",
    "image/webp"
];

export function validateImage(file) {
    if (!(file instanceof File)) {
        throw new Error("Please select an image.");
    }

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
        throw new Error("Only JPG, JPEG, PNG and WEBP images are allowed.");
    }

    if (file.size === 0) {
        throw new Error("The selected image is empty.");
    }

    if (file.size > MAX_IMAGE_SIZE) {
        throw new Error("Image size must not exceed 5 MB.");
    }

    return true;
}

export async function uploadImage(file, onProgress = () => {}) {
    validateImage(file);

    const formData = new FormData();

    formData.append("file", file);
    formData.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);

    const uploadUrl =
        `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`;

    return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();

        xhr.open("POST", uploadUrl);
        xhr.timeout = 120000;

        xhr.upload.onprogress = (event) => {
            if (event.lengthComputable) {
                const percent = Math.round(
                    (event.loaded / event.total) * 100
                );

                onProgress(Math.min(percent, 99));
            }
        };

        xhr.onload = () => {
            let result;

            try {
                result = JSON.parse(xhr.responseText);
            } catch {
                reject(new Error("Invalid Cloudinary response."));
                return;
            }

            if (
                xhr.status >= 200 &&
                xhr.status < 300 &&
                result.secure_url &&
                result.public_id
            ) {
                onProgress(100);

                resolve({
                    url: result.secure_url,
                    publicId: result.public_id,
                    width: result.width,
                    height: result.height,
                    format: result.format,
                    bytes: result.bytes
                });

                return;
            }

            reject(new Error(
                result.error?.message || "Image upload failed."
            ));
        };

        xhr.onerror = () => {
            reject(new Error("Network error. Please try again."));
        };

        xhr.ontimeout = () => {
            reject(new Error("Upload timed out. Please try again."));
        };

        xhr.onabort = () => {
            reject(new Error("Upload cancelled."));
        };

        onProgress(0);
        xhr.send(formData);
    });
}
