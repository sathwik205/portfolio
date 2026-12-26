// EDIT YOUR CONTENT HERE, or open editor.html for forms.
// Every word, date and link on the site comes from this file.
window.PORTFOLIO = {
  "profile": {
    "name": "Sathwik Sai Veerapuneni",
    "shortName": "Sathwik",
    "email": "veerapunenisathwik@gmail.com",
    "phone": "+91-6302894017",
    "location": "Punjab, India",
    "resume": "https://drive.google.com/file/d/1rCzvBk2MWBzSmkXou-yluoF7UXfD8mRH/view?usp=drive_link",
    "links": {
      "github": "https://github.com/sathwik205",
      "linkedin": "https://linkedin.com/in/veerapunenisathwikchowdary"
    }
  },
  "page": {
    "roleTitle": "Aspiring AI/ML engineer",
    "intro": "I train small neural networks and build the apps around them.",
    "statement": "I look for the signal in noisy data: leaf photos, sensor readings, sales logs, health numbers. Then I build something people can use with it.",
    "about": [
      "Computer science student in AI and machine learning at Lovely Professional University. Based in Punjab, India.",
      "Top 10 in a national-level hackathon. Two Oracle certifications. More than 100 data structures and algorithms problems solved."
    ],
    "closing": "Aspiring AI and ML engineer.\nWrite to me."
  },
  "projects": [
    {
      "id": "floravision",
      "artwork": "leaf",
      "title": "FloraVision",
      "description": "Screens crop leaves for disease with a phone camera.",
      "headline": "Six crops.\n27 leaf conditions.",
      "highlight": "One compact convolutional network for each crop, trained from scratch, about 20,000 parameters each.",
      "caption": "Built to spot marks like this one.",
      "problem": "Leaf diseases look alike in the early stages, and expert eyes are not always nearby.",
      "approach": "Each network is trained in Colab on PlantVillage images, exported to JSON and served by a Node.js backend. A Next.js site handles the camera, checks every upload, and returns an error rather than a guess when a model is missing or invalid.",
      "credit": "This is an early version and has not been validated for real diagnosis.",
      "tech": [
        "TensorFlow",
        "Keras",
        "TensorFlow.js",
        "Next.js",
        "TypeScript"
      ],
      "github": "https://github.com/sathwik205/FloraVision",
      "live": "",
      "metrics": {
        "crops": "6",
        "leaf conditions": "27",
        "parameters per network": "20k"
      }
    },
    {
      "id": "air-quality",
      "artwork": "city",
      "title": "Pollution Level Categorization",
      "description": "Sorts sensor readings into four air quality levels, from hazardous to good, by comparing each one with the seven most similar readings it has seen.",
      "headline": "",
      "highlight": "96.6% test accuracy on 1,000 held-out readings.",
      "caption": "",
      "problem": "A list of sensor values says little to most people. A clear level does.",
      "approach": "Readings are cleaned and scaled so that no single sensor dominates the distance. A grid search over 32 settings chose K-nearest neighbours with k = 7 and Manhattan distance, with closer neighbours counting for more.",
      "credit": "Team project. Co-author of the accompanying paper.",
      "tech": [
        "Python",
        "Pandas",
        "Scikit-Learn",
        "KNN"
      ],
      "github": "https://github.com/sathwik205/Pollution-Level-Categorization-using-K-Nearest-Neighbor",
      "live": "",
      "metrics": {
        "test accuracy": "96.6%",
        "cross-validation": "96.3%",
        "held-out readings": "1,000"
      }
    },
    {
      "id": "customer-segmentation",
      "artwork": "clusters",
      "title": "Customer Segmentation",
      "description": "Turns a raw sales log into four groups of customers by how recently, how often and how much they buy.",
      "headline": "Each stone is one customer.\nIts height is what they spent.",
      "highlight": "K-Means, with a silhouette score of 0.62.",
      "caption": "",
      "problem": "Treating every customer the same hides who is loyal, who is new and who is about to leave.",
      "approach": "Every customer gets a score for recency, frequency and spend. The scores are scaled, K-Means finds the groups, and PCA makes them visible. A Streamlit dashboard shows the clusters in 3D with a persona for each group.",
      "credit": "Team project. Co-author of the accompanying paper.",
      "tech": [
        "Python",
        "K-Means",
        "PCA",
        "Scikit-Learn",
        "Streamlit"
      ],
      "github": "https://github.com/sathwik205/Advanced-Customer-Segmentation-Persona-Generation",
      "live": "",
      "metrics": {
        "silhouette score": "0.62",
        "segments": "4"
      }
    },
    {
      "id": "family-health",
      "artwork": "pulse",
      "title": "Family Health AI Tracker",
      "description": "A health log for the whole family. It checks each reading, then uses Gemini to put the numbers in plain words.",
      "headline": "",
      "highlight": "",
      "caption": "",
      "problem": "Raw health readings need context before they are useful to a family.",
      "approach": "A Flask application validates more than seven kinds of readings before anything reaches the AI. Gemini 1.5 Flash then turns the checked numbers into a plain explanation and practical wellness tips.",
      "credit": "",
      "tech": [
        "Flask",
        "Gemini API",
        "Bootstrap 5",
        "JavaScript"
      ],
      "github": "",
      "live": "",
      "metrics": {}
    }
  ],
  "skillGroups": [
    {
      "key": "languages",
      "title": "Languages"
    },
    {
      "key": "aiml",
      "title": "Machine learning"
    },
    {
      "key": "core",
      "title": "Foundations"
    },
    {
      "key": "tools",
      "title": "Tools"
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
      "Data structures and algorithms",
      "object-oriented programming",
      "model optimization"
    ],
    "tools": [
      "MySQL",
      "JDBC",
      "Jupyter",
      "GitHub"
    ]
  },
  "education": [
    {
      "institution": "Lovely Professional University",
      "degree": "B.Tech in Computer Science and Engineering",
      "specialization": "AI and ML",
      "duration": "2023 – Present"
    },
    {
      "institution": "Narayana Junior College",
      "degree": "Intermediate",
      "specialization": "",
      "duration": "2021 – 2023"
    },
    {
      "institution": "Narayana High School",
      "degree": "Matriculation",
      "specialization": "",
      "duration": "2020 – 2021"
    }
  ],
  "certifications": [
    {
      "title": "Oracle Cloud Infrastructure",
      "desc": "AI Foundations Associate",
      "date": "2025",
      "link": "https://drive.google.com/file/d/18sEQT0DoaFQNZ9ylgClwzwNsSukv8iu8/view?usp=drive_link"
    },
    {
      "title": "Oracle Data Platform",
      "desc": "Foundations Associate",
      "date": "2025",
      "link": "https://drive.google.com/file/d/1ECwTWmlI5jfn7bw_E4WL8xdCAkoI4Pk-/view?usp=drive_link"
    },
    {
      "title": "DSA Certification, I Am Neo",
      "desc": "Data structures and algorithms program",
      "date": "2024",
      "link": ""
    }
  ],
  "achievements": [
    {
      "title": "Top 10, national-level hackathon",
      "desc": "Competitive event",
      "date": "Feb 2024",
      "link": ""
    },
    {
      "title": "100+ problems solved",
      "desc": "Data structures and algorithms on LeetCode",
      "date": "Ongoing",
      "link": "https://leetcode.com/sathwik205"
    }
  ]
};
