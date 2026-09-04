<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta http-equiv="Content-Security-Policy" content="default-src * 'unsafe-inline' 'unsafe-eval'; script-src * 'unsafe-inline' 'unsafe-eval'; connect-src * 'unsafe-inline'; img-src * data: blob: 'unsafe-inline'; frame-src *; style-src * 'unsafe-inline';">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
    <title>Alther That - Explorations</title>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500&family=Fraunces:opsz,wght@9..144,300;9..144,400&display=swap" rel="stylesheet">
    <script src="https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.2/gsap.min.js"></script>
    <style>
        body {
            margin: 0;
            padding: 0;
            overflow: hidden;
            font-family: 'Inter', sans-serif;
            background-color: #f5f5f5;
            color: #1a1a1a;
        }
        #scene {
            position: fixed;
            top: 0;
            left: 0;
            width: 100vw;
            height: 100vh;
            z-index: 1;
            touch-action: none;
            cursor: grab;
        }
        #scene:active { cursor: grabbing; }
        .nav {
            position: fixed;
            top: 0;
            width: 100%;
            padding: 2rem;
            display: flex;
            justify-content: space-between;
            align-items: center;
            z-index: 10;
            pointer-events: none;
            box-sizing: border-box;
        }
        .nav * { pointer-events: auto; }
        .logo {
            font-family: 'Fraunces', serif;
            font-size: 1.5rem;
            text-decoration: none;
            color: inherit;
            font-weight: 400;
        }
        nav a {
            margin-left: 2rem;
            text-decoration: none;
            color: inherit;
            font-size: 0.9rem;
            opacity: 0.6;
            transition: opacity 0.3s;
        }
        nav a.active, nav a:hover { opacity: 1; }
        .nav-right { display: flex; gap: 1rem; }
        .filter-btn, .menu-btn {
            background: none;
            border: 1px solid #1a1a1a;
            padding: 0.5rem 1rem;
            cursor: pointer;
            font-family: inherit;
            font-size: 0.8rem;
            transition: all 0.3s;
        }
        .filter-btn:hover, .menu-btn:hover {
            background: #1a1a1a;
            color: #fff;
        }
        .filters {
            position: fixed;
            left: 2rem;
            top: 50%;
            transform: translateY(-50%) translateX(-120%);
            z-index: 10;
            transition: transform 0.6s cubic-bezier(0.23, 1, 0.32, 1);
        }
        .filters.open { transform: translateY(-50%) translateX(0); }
        .filters h3 {
            font-family: 'Fraunces', serif;
            margin-bottom: 1rem;
            font-weight: 400;
        }
        .filters ul { list-style: none; padding: 0; }
        .filters button {
            display: block;
            width: 100%;
            text-align: left;
            background: none;
            border: none;
            padding: 0.5rem 0;
            cursor: pointer;
            font-family: inherit;
            font-size: 1rem;
            opacity: 0.5;
            transition: opacity 0.3s;
        }
        .filters button.active, .filters button:hover { opacity: 1; }
        .bottom-bar {
            position: fixed;
            bottom: 0;
            left: 0;
            width: 100%;
            background: #333;
            color: white;
            display: flex;
            padding: 0.5rem 2rem;
            box-sizing: border-box;
            z-index: 10;
            font-size: 0.8rem;
            gap: 2rem;
        }
        .bottom-bar div { display: flex; gap: 1rem; align-items: center; }
        .bottom-bar span.dot { display: inline-block; width: 8px; height: 8px; background: white; border-radius: 50%; }
        .info-panel {
            position: fixed;
            left: 0;
            right: 0;
            bottom: 0;
            z-index: 20;
            padding: 4rem 2rem 4.5rem;
            background: linear-gradient(to top, rgba(245,245,245,0.9) 10%, rgba(245,245,245,0) 100%);
            opacity: 0;
            pointer-events: none;
        }
        .info-panel-inner {
            max-width: 480px;
            margin: 0 auto;
            text-align: center;
        }
        .info-panel h2 {
            font-family: 'Fraunces', serif;
            font-size: 1.5rem;
            margin: 0 0 0.4rem;
            font-weight: 400;
        }
        .info-panel p.cat {
            text-transform: uppercase;
            font-size: 0.75rem;
            letter-spacing: 1px;
            opacity: 0.5;
            margin: 0 0 0.6rem;
        }
        .info-panel p.desc {
            font-size: 0.9rem;
            line-height: 1.6;
            opacity: 0.7;
            margin: 0;
        }
        .close-zoom {
            position: fixed;
            top: 2rem;
            right: 2rem;
            font-size: 2rem;
            line-height: 1;
            background: none;
            border: none;
            cursor: pointer;
            color: inherit;
            opacity: 0;
            pointer-events: none;
            z-index: 20;
            transition: opacity 0.3s;
        }
        .close-zoom.visible { opacity: 0.6; pointer-events: auto; }
        .close-zoom.visible:hover { opacity: 1; }
        .loader {
            position: fixed;
            inset: 0;
            background: #f5f5f5;
            z-index: 1000;
            display: flex;
            flex-direction: column;
            justify-content: center;
            align-items: center;
            transition: opacity 0.6s;
        }
        .loader.hidden { opacity: 0; pointer-events: none; }
        .loader-bar { width: 200px; height: 2px; background: #ddd; margin-bottom: 1rem; position: relative; overflow: hidden; }
        .loader-bar span { position: absolute; left: 0; top: 0; height: 100%; width: 50%; background: #1a1a1a; animation: load 1.5s infinite ease-in-out; }
        @keyframes load { 0% { transform: translateX(-100%); } 100% { transform: translateX(200%); } }
    
        /* ===== MOBILE RESPONSIVE ===== */
        .mobile-menu {
            display: none;
        }

        .site-footer {
            position: fixed;
            bottom: 0;
            left: 0;
            right: 0;
            z-index: 15;
            background: rgba(20,20,20,.92);
            color: #fff;
            backdrop-filter: blur(12px);
            font-size: .75rem;
        }

        .footer-grid {
            display: grid;
            grid-template-columns: repeat(4, 1fr);
            padding: 10px 2rem;
            border-bottom: 1px solid rgba(255,255,255,.15);
        }

        .footer-grid a {
            color: inherit;
            text-decoration: none;
            opacity: .8;
        }

        .footer-bottom {
            padding: 8px 2rem;
            display: flex;
            justify-content: space-between;
            opacity: .75;
        }

        .footer-menu-toggle {
            display: none;
        }

        @media (max-width: 768px) {
            body {
                overflow: hidden;
            }

            .nav {
                padding: 1rem;
            }

            .logo {
                font-size: 1.2rem;
            }

            nav {
                display: none;
            }

            .filter-btn {
                padding: .45rem .7rem;
            }

            .filters {
                left: 1rem;
            }

            .bottom-bar {
                display: none;
            }

            .site-footer {
                font-size: .68rem;
            }

            /* Collapsed by default: grid hides, toggle bar (footer-bottom) stays as the "hamburger" trigger */
            .footer-grid {
                grid-template-columns: 1fr;
                gap: 2px;
                max-height: 0;
                padding: 0 1rem;
                border-bottom: none;
                opacity: 0;
                overflow: hidden;
                transition: max-height .4s ease, padding .35s ease, opacity .3s ease;
            }

            .site-footer.menu-open .footer-grid {
                max-height: 240px;
                padding: 14px 1rem 10px;
                border-bottom: 1px solid rgba(255,255,255,.15);
                opacity: 1;
            }

            .footer-grid a {
                padding: 6px 0;
            }

            .footer-bottom {
                padding: 10px 1rem;
                align-items: center;
                opacity: 1;
            }

            .footer-copyright {
                display: none;
            }

            .footer-brand {
                font-weight: 300;
                letter-spacing: .5px;
            }

            .footer-brand b {
                font-weight: 600;
                color: #fff;
            }

            .footer-menu-toggle {
                display: flex;
                align-items: center;
                gap: 6px;
                background: none;
                border: none;
                color: inherit;
                font: inherit;
                font-size: .75rem;
                letter-spacing: .5px;
                cursor: pointer;
                padding: 0;
            }

            .footer-menu-toggle .toggle-icon {
                display: inline-block;
                font-size: 1.05rem;
                line-height: 1;
                transition: transform .3s ease;
            }

            .site-footer.menu-open .footer-menu-toggle .toggle-icon {
                transform: rotate(45deg);
            }

            .info-panel {
                padding: 3rem 1rem 7rem;
            }

            .close-zoom {
                top: 1rem;
                right: 1rem;
            }
        }

        @media (max-height: 600px) {
            .site-footer {
                display: none;
            }
        }

    </style>
    <script type="importmap">
    {
        "imports": {
            "three": "https://unpkg.com/three@0.160.0/build/three.module.js",
            "three/addons/": "https://unpkg.com/three@0.160.0/examples/jsm/"
        }
    }
    </script>
</head>
<body>
    <canvas id="scene"></canvas>
    <header class="nav">
        <a href="#" class="logo">alther that</a>
        <nav>
            <a href="#">Shop</a>
            <a href="#" class="active">Explorations</a>
            <a href="#">Information</a>
            <a href="#">Archive</a>
        </nav>
        <div class="nav-right">
            <button class="filter-btn" id="filterBtn">Filters <span>+</span></button>
        </div>
    </header>
    <aside class="filters" id="filters">
        <h3>Filters</h3>
        <ul>
            <li><button class="active" data-cat="all">All</button></li>
            <li><button data-cat="environment">Environment</button></li>
            <li><button data-cat="product">Product</button></li>
            <li><button data-cat="prototype">Prototype</button></li>
            <li><button data-cat="research">Research</button></li>
        </ul>
    </aside>
    <div class="bottom-bar" style="display:none">
    </div>

    <footer class="site-footer" id="siteFooter">
        <div class="footer-grid" id="footerGrid">
            <a href="#">Shop</a>
            <a href="#">Explorations</a>
            <a href="#">Information</a>
            <a href="#">Archive</a>
        </div>
        <div class="footer-bottom">
            <span class="footer-brand"><b>ALTHER</b>THAT</span>
            <span class="footer-copyright">© 2026 All exploration reserved</span>
            <button class="footer-menu-toggle" id="footerMenuToggle" aria-expanded="false" aria-controls="footerGrid">
                Menu <span class="toggle-icon">+</span>
            </button>
        </div>
    </footer>
    <button class="close-zoom" id="closeZoom" aria-label="Close">×</button>
    <div class="info-panel" id="infoPanel" aria-hidden="true">
        <div class="info-panel-inner">
            <h2 id="infoTitle"></h2>
            <p class="cat" id="infoCategory"></p>
            <p class="desc" id="infoDesc"></p>
        </div>
    </div>
    <div class="loader" id="loader">
        <div class="loader-bar"><span></span></div>
        <p>Loading structure...</p>
    </div>

    <div id="upload-panel" style="position: fixed; top: 2rem; left: 2rem; z-index: 100; background: white; padding: 1rem; border: 1px solid #000; display: none;">
        <form id="uploadForm">
            <input type="file" id="imageInput" accept="image/*" required>
            <button type="submit" class="filter-btn">Upload</button>
        </form>
        <button onclick="document.getElementById('upload-panel').style.display='none'" class="filter-btn">Close</button>
    </div>

    <script type="module" src="main.js"></script>
</body>
</html>