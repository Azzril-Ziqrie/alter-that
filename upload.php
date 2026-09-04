<?php
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (isset($_FILES['image'])) {
        $target_dir = "uploads/";
        $file_extension = pathinfo($_FILES["image"]["name"], PATHINFO_EXTENSION);
        $new_filename = uniqid() . '.' . $file_extension;
        $target_file = $target_dir . $new_filename;

        if (move_uploaded_file($_FILES["image"]["tmp_name"], $target_file)) {
            echo json_encode(["status" => "success", "filename" => $new_filename]);
        } else {
            http_response_code(500);
            echo json_encode(["status" => "error", "message" => "Failed to upload file"]);
        }
    } else {
        http_response_code(400);
        echo json_encode(["status" => "error", "message" => "No image uploaded"]);
    }
    exit;
}
?>
