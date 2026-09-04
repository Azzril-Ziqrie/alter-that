<?php
require 'db.php';

header('Content-Type: application/json');

try {
    $stmt = $pdo->query("SELECT p.id, p.title, p.description as `desc`, c.name as category, p.file_path 
                         FROM photos p 
                         LEFT JOIN categories c ON p.category_id = c.id");
    $photos = $stmt->fetchAll();
    
    echo json_encode($photos);
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(['error' => $e->getMessage()]);
}
?>