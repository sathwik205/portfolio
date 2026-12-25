// EDIT YOUR CONTENT HERE — or open editor.html for forms.
// Projects, achievements, profile and page copy all live in this file.
// Keep project IDs stable. Publish this file together with any new images.
window.PORTFOLIO = {
  "profile": {
    "name": "Sathwik Sai Veerapuneni",
    "typedRoles": [
      "AI/ML Engineer",
      "Machine Learning Enthusiast",
      "Problem Solver"
    ],
    "tagline": "Engineering intelligent systems beyond boundaries.",
    "email": "veerapunenisathwik@gmail.com",
    "phone": "+91-6302894017",
    "location": "Punjab, India",
    "resume": "https://drive.google.com/file/d/1rCzvBk2MWBzSmkXou-yluoF7UXfD8mRH/view?usp=drive_link",
    "links": {
      "github": "https://github.com/sathwik205",
      "linkedin": "https://linkedin.com/in/veerapunenisathwikchowdary"
    },
    "shortName": "Sathwik",
    "surname": "Veerapuneni",
    "initials": "SV",
    "portraitWebp": "assets/sathwik.webp",
    "portraitPng": "assets/sathwik.png",
    "portraitSmall": "assets/sathwik-160.webp",
    "portraitMedium": "assets/sathwik-800.webp"
  },
  "page": {
    "heroStatus": "AI/ML engineer in training",
    "headlineStart": "Sathwik",
    "headlineMain": "connects",
    "headlineAccent": "the dots.",
    "heroDescription": "I’m a computer science student at Lovely Professional University, specializing in machine learning. I take scattered data and find the line that runs through it.",
    "identityTagline": "Problem solver. Builder. Perpetual learner.",
    "biography": "Aspiring AI/ML Engineer with a strong foundation in Machine Learning, Data Structures, and Object-Oriented Programming. Passionate about building intelligent systems and solving real-world problems through data-driven approaches.",
    "introBiography": "I’m Sathwik, a Computer Science & Engineering student specializing in ML/AI at Lovely Professional University. I enjoy turning complex data into practical, intelligent applications.",
    "dsaCount": "100+",
    "coreFocus": "AI / ML",
    "roleTitle": "Aspiring AI/ML engineer",
    "quote": "Engineering intelligent systems\nbeyond boundaries.",
    "services": [
      "Machine learning solutions",
      "Data analysis & preprocessing",
      "Model optimization",
      "Flask backend development"
    ]
  },
  "projects": [
    {
      "title": "FloraVision",
      "icon": "fas fa-leaf",
      "tag": "Computer vision | CNN",
      "description": "An app for screening crop leaves with a phone camera. Six crops, 27 leaf conditions, and one compact neural network per crop, trained from scratch.",
      "tech": [
        "TensorFlow",
        "Keras",
        "TensorFlow.js",
        "Next.js",
        "TypeScript"
      ],
      "highlight": "About 20,000 parameters per network, small enough to run live on this page.",
      "metrics": {
        "crops": "6",
        "leaf conditions": "27",
        "parameters": "20k"
      },
      "github": "https://github.com/sathwik205/FloraVision",
      "color": "green",
      "id": "floravision",
      "category": "ml",
      "artwork": "leaf",
      "posterTitle": "FLORAVISION",
      "problem": "Leaf diseases look alike in the early stages, and expert eyes are not always nearby.",
      "approach": "A compact convolutional network per crop, trained in Colab on PlantVillage images, then exported to JSON and served by a Node.js API that checks every upload.",
      "credit": "An early version, not yet validated for real diagnosis."
    },
    {
      "title": "Pollution Level Categorization",
      "icon": "fas fa-smog",
      "tag": "KNN | Classification",
      "description": "A K-nearest-neighbours classifier that sorts sensor readings into pollution levels by asking the most similar readings it has already seen.",
      "tech": [
        "Python",
        "Pandas",
        "Scikit-Learn",
        "KNN"
      ],
      "highlight": "Grid search over 32 settings picked k = 7 with Manhattan distance.",
      "metrics": {
        "test accuracy": "96.6%",
        "cross-validation": "96.3%",
        "held-out readings": "1,000"
      },
      "github": "https://github.com/sathwik205/Pollution-Level-Categorization-using-K-Nearest-Neighbor",
      "color": "cyan",
      "id": "air-quality",
      "category": "ml",
      "artwork": "city",
      "posterTitle": "A CLEARER\nTOMORROW.",
      "problem": "Environmental sensor readings need to be translated into understandable air-quality categories.",
      "approach": "A preprocessing and feature-scaling pipeline prepares sensor data for a KNN classification model.",
      "credit": "Team project. Co-author of the accompanying paper."
    },
    {
      "title": "Customer Segmentation",
      "icon": "fas fa-users-cog",
      "tag": "Clustering | RFM",
      "description": "Turns a raw sales log into customer groups a marketing team can act on, using how recently, how often and how much each person buys.",
      "tech": [
        "Python",
        "K-Means",
        "PCA",
        "Scikit-Learn",
        "Streamlit"
      ],
      "highlight": "An interactive Streamlit dashboard with 3D clusters and persona charts.",
      "metrics": {
        "silhouette score": "0.62",
        "segments": "4"
      },
      "github": "https://github.com/sathwik205/Advanced-Customer-Segmentation-Persona-Generation",
      "color": "purple",
      "id": "customer-segmentation",
      "category": "ml",
      "artwork": "clusters",
      "posterTitle": "CUSTOMER\nSEGMENTATION",
      "problem": "Treating every customer the same hides who is loyal, who is new and who is about to leave.",
      "approach": "Score each customer on recency, frequency and spend, scale the scores, then let K-Means find the groups.",
      "credit": "Team project. Co-author of the accompanying paper."
    },
    {
      "title": "Family Health AI Tracker",
      "icon": "fas fa-heartbeat",
      "tag": "Generative AI | Full-Stack",
      "description": "A health log for the whole family. It checks each reading, then asks Gemini 1.5 Flash to put the numbers into plain words and practical wellness tips.",
      "tech": [
        "Flask",
        "Gemini API",
        "Bootstrap 5",
        "JavaScript"
      ],
      "highlight": "A custom DataValidator checks 7+ kinds of readings before the AI sees them.",
      "metrics": {
        "accuracy": "100%",
        "precision": "100%",
        "recall": "0.5s"
      },
      "github": "",
      "color": "blue",
      "id": "family-health",
      "category": "ai",
      "artwork": "pulse",
      "posterTitle": "HEALTH,\nREIMAGINED.",
      "hideMetrics": true,
      "problem": "Raw health readings need context to become useful wellness information.",
      "approach": "A Flask application validates physiological data and uses the Gemini API to turn vitals into contextual wellness tips."
    }
  ],
  "education": [
    {
      "institution": "Lovely Professional University",
      "degree": "B.Tech — Computer Science & Engineering",
      "specialization": "ML/AI",
      "duration": "Aug '23 – Present",
      "color": "#ff8c00"
    },
    {
      "institution": "Narayana Junior College",
      "degree": "Intermediate",
      "duration": "Aug '21 – Mar '23",
      "color": "#00f2ff"
    },
    {
      "institution": "Narayana High School",
      "degree": "Matriculation",
      "duration": "Apr '20 – Jun '21",
      "color": "#bc13fe"
    }
  ],
  "skills": {
    "languages": [
      "Python",
      "Java",
      "C++",
      "Kotlin"
    ],
    "aiml": [
      "Scikit-Learn",
      "TensorFlow",
      "Flask"
    ],
    "core": [
      "DSA",
      "OOP",
      "Model Optimization"
    ],
    "tools": [
      "MySQL",
      "JDBC",
      "Jupyter Notebook",
      "GitHub"
    ]
  },
  "skillGroups": [
    {
      "key": "languages",
      "title": "Languages",
      "symbol": "{ }",
      "description": "Python, Java, C++ and Kotlin form the foundation for turning an idea into working software."
    },
    {
      "key": "aiml",
      "title": "AI & machine learning",
      "symbol": "◉",
      "description": "From preprocessing with Scikit-Learn to building models with TensorFlow and serving them with Flask."
    },
    {
      "key": "core",
      "title": "Core foundations",
      "symbol": "⌘",
      "description": "Data structures, object-oriented programming and model optimization support reliable problem solving."
    },
    {
      "key": "tools",
      "title": "Developer tools",
      "symbol": "▤",
      "description": "MySQL and JDBC for data, Jupyter for experiments, and GitHub for sharing the work."
    }
  ],
  "achievements": [
    {
      "icon": "fas fa-trophy",
      "title": "Top 10 Rank in Hackathon",
      "date": "Feb 2024",
      "desc": "Secured top 10 position in a competitive national-level hackathon.",
      "link": null,
      "badge": "10"
    },
    {
      "icon": "fas fa-terminal",
      "title": "100+ DSA Problems Solved",
      "date": "Ongoing",
      "desc": "Consistently solving algorithmic challenges on LeetCode.",
      "link": "https://leetcode.com/sathwik205",
      "badge": "100+"
    }
  ],
  "certifications": [
    {
      "icon": "fas fa-cloud",
      "title": "Oracle Cloud Infrastructure 2025",
      "date": "2025",
      "desc": "Oracle Cloud Infrastructure 2025 AI Foundations Associate.",
      "link": "https://drive.google.com/file/d/18sEQT0DoaFQNZ9ylgClwzwNsSukv8iu8/view?usp=drive_link"
    },
    {
      "icon": "fas fa-database",
      "title": "Oracle Data Platform 2025",
      "date": "2025",
      "desc": "Oracle Data Platform 2025 Foundations Associate.",
      "link": "https://drive.google.com/file/d/1ECwTWmlI5jfn7bw_E4WL8xdCAkoI4Pk-/view?usp=drive_link"
    },
    {
      "icon": "fas fa-code-branch",
      "title": "DSA Certification, I Am Neo",
      "date": "2024",
      "desc": "Intensive Data Structures & Algorithms program completion.",
      "link": null
    }
  ]
};
