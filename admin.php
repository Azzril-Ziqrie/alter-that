<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Admin Dashboard - Alther That</title>
    <style>
        body { font-family: sans-serif; padding: 2rem; background: #f5f5f5; }
        .container { max-width: 800px; margin: 0 auto; background: white; padding: 2rem; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
        .form-group { margin-bottom: 1rem; }
        label { display: block; margin-bottom: .5rem; font-weight: bold; }
        input, textarea, select { width: 100%; padding: .5rem; box-sizing: border-box; }
        button { background: #1a1a1a; color: white; padding: .7rem 1.5rem; border: none; cursor: pointer; }
        table { width: 100%; border-collapse: collapse; margin-top: 2rem; }
        th, td { border: 1px solid #ddd; padding: .8rem; text-align: left; }
        .delete-btn { color: red; text-decoration: none; font-size: 0.8rem; }
    </style>
</head>
<body>
    <div class="container">
        <h2>Upload Photo</h2>
        <form action="admin.php" method="POST" enctype="multipart/form-data">
            <div class="form-group">
                <label>Title</label>
                <input type="text" name="title" required>
            </div>
            <div class="form-group">
                <label>Description</label>
                <textarea name="description" rows="3"></textarea>
            </div>
            <div class="form-group">
                <label>Category</label>
                <select name="category_id">
                    <?php
                    require 'db.php';
                    $cats = $pdo->query("SELECT * FROM categories")->fetchAll();
                    foreach($cats as $cat) echo "<option value='{$cat['id']}'>{$cat['name']}</option>";
                    ?>
                </select>
            </div>
            <div class="form-group">
                <label>Image File</label>
                <input type="file" name="photo" accept="image/*" required>
            </div>
            <button type="submit" name="upload">Upload Photo</button>
        </form>

        <table>
            <thead>
                <tr>
                    <th>Title</th>
                    <th>Category</th>
                    <th>Action</th>
                </tr>
            </thead>
            <tbody>
                <?php
                if (isset($_GET['delete'])) {
                    $stmt = $pdo->prepare("DELETE FROM photos WHERE id = ?");
                    $stmt->execute([$_GET['delete']]);
                    header("Location: admin.php");
                }

                if (isset($_POST['upload'])) {
                    $title = $_POST['title'];
                    $desc = $_POST['description'];
                    $cat_id = $_POST['category_id'];
                    
                    $filename = time() . '_' . $_FILES['photo']['name'];
                    $target = 'uploads/' . $filename;
                    
                    if (move_uploaded_file($_FILES['photo']['tmp_name'], $target)) {
                        $stmt = $pdo->prepare("INSERT INTO photos (title, description, category_id, file_path) VALUES (?, ?, ?, ?)");
                        $stmt->execute([$title, $desc, $cat_id, $target]);
                        echo "<p style='color: green;'>Photo uploaded successfully!</p>";
                    } else {
                        echo "<p style='color: red;'>Upload failed. Check folder permissions or file size.</p>";
                    }
                }

                $photos = $pdo->query("SELECT p.*, c.name as cat_name FROM photos p JOIN categories c ON p.category_id = c.id")->fetchAll();
                foreach($photos as $p) {
                    echo "<tr>
                        <td>{$p['title']}</td>
                        <td>{$p['cat_name']}</td>
                        <td><a class='delete-btn' href='?delete={$p['id']}'>Delete</a></td>
                    </tr>";
                }
                ?>
            </tbody>
        </table>
    </div>
</body>
</html>
