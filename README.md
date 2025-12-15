# 🧠 EmotionSense - AI Face Emotion Recognition

A real-time face emotion detection web app powered by AI. Detects 7 emotions using your camera with a beautiful white frosted glass UI.

![EmotionSense Demo](https://img.shields.io/badge/AI-Face%20Emotion%20Detection-blue)
![License](https://img.shields.io/badge/license-MIT-green)

## ✨ Features

- 📷 **Real-time Camera Feed** - Large circular camera with animated gradient ring
- 🎭 **7 Emotion Detection** - Happy, Sad, Angry, Surprised, Fearful, Disgusted, Neutral
- 🎯 **Enhanced Face Tracking** - Colored landmarks (eyes, mouth, nose) with glow effects
- 📊 **Live Percentages** - Emotion probabilities displayed on camera feed
- 📜 **Emotion History** - Sidebar tracking recent emotion changes
- 💎 **Premium UI** - White frosted glass theme with smooth animations

## 🚀 Quick Start

1. **Clone the repository**
   ```bash
   git clone https://github.com/YOUR_USERNAME/face-emotion-detector.git
   cd face-emotion-detector
   ```

2. **Start a local server**
   ```bash
   npx serve .
   ```

3. **Open in browser**
   ```
   http://localhost:3000
   ```

4. **Allow camera access** and start detecting emotions!

## 🛠️ Technologies Used

| Technology | Purpose |
|------------|---------|
| **face-api.js** | Face detection & emotion recognition |
| **TensorFlow.js** | Machine learning backend |
| **WebRTC** | Camera access |
| **HTML5 Canvas** | Face tracking overlay |
| **CSS3** | Glassmorphism & animations |

## 📁 Project Structure

```
face-emotion-detector/
├── index.html    # Main HTML structure
├── styles.css    # White frosted glass theme
├── app.js        # Detection logic & UI
└── README.md     # Documentation
```

## 🎨 UI Features

- **Glassmorphism** - Frosted glass effect with blur
- **Conic Gradient Ring** - Animated rainbow border around camera
- **Floating Background Orbs** - Animated decorative elements
- **Expression Smoothing** - Stable, jitter-free emotion readings

## 📱 Responsive Design

Works on desktop and mobile devices with adaptive layout.

## 📄 License

MIT License - feel free to use in your projects!

## 🙏 Credits

- [face-api.js](https://github.com/vladmandic/face-api) by @vladmandic
- Fonts: Inter & Poppins from Google Fonts
