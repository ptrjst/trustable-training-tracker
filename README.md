# Trustable Training Tracker v6.6

[![Version](https://img.shields.io/badge/version-6.6-blue.svg)](https://github.com/yourusername/trustable-training-tracker)
[![License](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)

**A comprehensive, interactive workshop facilitation tool for trainers, coaches, and educators.**

Trustable Training Tracker is a browser-based Kanban board designed specifically for managing training workshops, Scrum simulations, and educational sessions. Track progress through topics, manage timing, facilitate team voting, and capture learning outcomes - all in a single, elegant interface.

---

## 🎯 Key Features

### Workshop Management
- **📋 Kanban-Style Board**: Drag-and-drop cards through To Do → In Progress → Done columns
- **⏱️ Integrated Timer**: Track elapsed time with pause/resume functionality
- **📊 Real-Time Progress**: Visual burndown chart with ideal vs. actual progress
- **🎨 Session Organization**: Color-coded swim lanes for workshop sessions
- **☕ Break Management**: Full-screen break timer with countdown and notifications

### Presentation Mode
- **🎥 Full-Screen Presentation**: Press F5 to enter presentation mode
- **⌨️ Keyboard Navigation**: Arrow keys, Space, Home/End for navigation
- **⚫ Black/White Screen**: Press B or W for audience management
- **📝 Speaker Notes Window**: Separate window with countdown timer and facilitation notes
- **🔄 Smart Resume**: Automatically resumes from current progress

### Facilitation Tools
- **🅿️ Parking Lot**: Capture questions and action items during sessions
- **👥 Team Management**: Configure multiple teams with scenarios
- **🎯 Learning Objectives**: Track and assess workshop goals
- **🗳️ Fist-of-Five Voting**: Built-in retrospective assessment (1-5 scale)
- **📄 Export Options**: Generate handouts in HTML or Markdown formats

### Progress Tracking
- **📈 Burndown Chart**: Visual progress with ideal vs. actual pace
- **📊 Activity Log**: Complete audit trail of all workshop events
- **💾 Auto-Save**: Progress automatically saved to browser storage
- **🔄 State Persistence**: Resume exactly where you left off

---

## 🚀 Quick Start

### Option 1: Load from File
1. Download `trustable-tracker-v6.6.html` and `trustable-tracker-v6.6.js`
2. Open `trustable-tracker-v6.6.html` in any modern browser
3. Click "Load Content" and select your workshop JSON file
4. Start facilitation!

### Option 2: Use Default Content
1. Open `trustable-tracker-v6.6.html`
2. Click "Use Default Content" to load example Scrum training
3. Explore the interface with sample data

### Option 3: Host on GitHub Pages
1. Fork this repository
2. Enable GitHub Pages in repository settings
3. Access via `https://yourusername.github.io/trustable-training-tracker/`

---

## 📁 File Structure

```
trustable-training-tracker/
│
├── trustable-tracker-v6.6.html          # Main application interface
├── trustable-tracker-v6.6.js            # Core application logic
├── workshop-schema-v6.6.json            # JSON schema definition
├── example-workshop-v6.json             # Sample workshop content
│
└── README.md                             # This file
```

---

## 🎓 Workshop Content Structure

Workshops are defined in JSON format following this structure:

```json
{
  "workshop": {
    "title": "🎯 Your Workshop Title",
    "presenter": {
      "name": "Your Name",
      "jobTitle": "Your Role",
      "link": "https://linkedin.com/in/yourprofile"
    },
    "description": "Workshop description",
    "learningObjectives": [
      "Objective 1",
      "Objective 2",
      "Objective 3"
    ],
    "teams": [
      {
        "name": "Team Alpha",
        "memberCount": 6,
        "scenario": "Simulation scenario"
      }
    ],
    "sessions": [
      {
        "id": "session-1",
        "title": "Session 1: Introduction",
        "icon": "☕",
        "color": "#e3f2fd",
        "cards": [
          {
            "id": "card-1",
            "title": "Welcome & Introduction",
            "type": "intro",
            "duration": "15 min",
            "image": "https://example.com/image.jpg",
            "content": [
              "Point 1",
              "Point 2"
            ],
            "links": [
              {
                "title": "Resource",
                "url": "https://example.com"
              }
            ],
            "notes": "Speaker notes for facilitation"
          }
        ],
        "breakAfter": {
          "title": "Coffee Break",
          "duration": "15 minutes"
        }
      }
    ]
  }
}
```

### Card Types
- `intro` - Workshop introduction
- `activity` - Hands-on exercise
- `theory` - Lecture/teaching content
- `discussion` - Group discussion
- `practice` - Practice session
- `concept` - Conceptual explanation
- `roles` - Role definitions
- `events` - Event descriptions
- `method` - Methodology explanation
- `artifacts` - Artifact descriptions
- `important` - Critical information
- `setup` - Setup instructions
- `context` - Background context
- `ux` - User experience focus
- `takeaway` - Key takeaways
- `closing` - Session closing

---

## ⌨️ Keyboard Shortcuts

### Presentation Mode
- **F5** - Enter presentation mode
- **Escape** - Exit presentation mode (or close current modal)
- **Space / → / ↓ / Enter** - Next card
- **← / ↑ / Backspace** - Previous card
- **Home** - First card
- **End** - Last card
- **B or .** - Toggle black screen
- **W or ,** - Toggle white screen

### General Navigation
- **N** - Open speaker notes window (outside presentation)
- **O** - Toggle learning objectives panel
- **Ctrl/Cmd + S** - Save progress

---

## 🎨 Customization

### Colors
Session colors are defined in the JSON. Use hex codes for custom color schemes:
```json
"color": "#e3f2fd"  // Light blue
```

### Icons
Use any emoji for session and card type icons:
```json
"icon": "☕"  // Coffee cup
```

### Timing
Durations support multiple formats:
- `"15 min"`, `"15 mins"`, `"15 minutes"`
- `"1 hour"`, `"1 hr"`, `"1 h"`

---

## 📊 Data Persistence

All data is stored locally in your browser using `localStorage`:

- **Workshop Progress** - Card positions, timer state
- **Activity Log** - Complete audit trail
- **Parking Lot** - Questions and follow-ups
- **Team Configuration** - Team setups
- **Learning Objective Votes** - Retrospective assessments

**Note:** Data persists across browser sessions but is specific to each browser. Export your activity log before clearing browser data.

---

## 📤 Export Features

### Activity Log
Export comprehensive JSON report including:
- Workshop metadata
- Progress summary (cards completed, time elapsed)
- Parking lot statistics
- Learning objective assessments
- Complete activity timeline

### Handouts
Generate participant handouts in two formats:
- **HTML** - Styled, printable document with images
- **Markdown** - Plain text for easy editing

Options:
- Include or exclude speaker notes
- Automatic table of contents
- Clickable resource links

---

## 🔧 Technical Requirements

### Browser Support
- ✅ Chrome 90+
- ✅ Firefox 88+
- ✅ Safari 14+
- ✅ Edge 90+

### Dependencies
All dependencies loaded via CDN:
- [QRCode.js](https://cdn.jsdelivr.net/npm/qrcodejs@1.0.0/) - QR code generation
- [Chart.js](https://cdn.jsdelivr.net/npm/chart.js@3.9.1/) - Burndown charts

### File Size
- HTML: ~40 KB
- JavaScript: ~65 KB
- Total: ~105 KB (uncompressed)

---

## 🎯 Use Cases

### Scrum Training
- Facilitate Sprint simulations
- Track ceremony timing
- Manage multiple teams
- Assess learning objectives

### Workshop Facilitation
- Keep sessions on schedule
- Manage Q&A parking lot
- Track participant progress
- Generate session reports

### Conference Presentations
- Full-screen presentation mode
- Speaker notes with countdown
- Flexible break management
- Professional appearance

### Educational Sessions
- Organize course content
- Track student progress
- Manage activities and discussions
- Export learning materials

---

## 📋 Best Practices

### Workshop Preparation
1. **Create workshop JSON** using schema as template
2. **Test content** with "Use Default Content" first
3. **Prepare speaker notes** for each card
4. **Set realistic durations** based on past experience
5. **Configure teams** before workshop starts

### During Facilitation
1. **Start timer** at workshop beginning
2. **Use parking lot** for off-topic questions
3. **Open speaker notes** in separate window
4. **Monitor burndown** during breaks
5. **Move cards** as you progress

### Post-Workshop
1. **Export activity log** immediately
2. **Conduct fist-of-five** retrospective
3. **Export voting results**
4. **Generate handouts** for participants
5. **Save workshop file** for next time

---

## 🐛 Known Issues & Limitations

### Current Limitations
- No multi-user real-time collaboration
- Data stored locally (not cloud-synced)
- No mobile app version (browser only)
- Image hosting required for card images

### Workarounds
- **Multi-user**: Share screen via video call
- **Cloud sync**: Use browser sync features or manual export
- **Mobile**: Responsive design works on tablets (not recommended for phones)
- **Images**: Use image hosting service (Imgur, Unsplash, etc.)

---

## 🚧 Roadmap (Future Versions)

### v7.0 (Planned)
- [ ] Cloud storage integration
- [ ] Real-time multi-facilitator support
- [ ] Mobile app (PWA)
- [ ] Enhanced analytics dashboard
- [ ] Template library

### v7.5 (Consideration)
- [ ] Participant view (read-only)
- [ ] Integration with learning management systems
- [ ] Advanced reporting with charts
- [ ] Customizable themes
- [ ] Video embedding support

---

## 🤝 Contributing

Contributions are welcome! This project was developed through iterative collaboration and benefits from diverse perspectives.

### How to Contribute
1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

### Development Guidelines
- Follow existing code style
- Test thoroughly in multiple browsers
- Update documentation
- Add examples if creating new features
- Maintain backward compatibility with JSON schema

---

## 📜 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

**In short**: Feel free to use, modify, and distribute this software for any purpose, including commercial use.

---

## 👤 Author

**Peter Joost**  
Process Architect & Agile Coach

- LinkedIn: [linkedin.com/in/peter-joost](https://linkedin.com/in/peter-joost)

---

## 🙏 Acknowledgments

- Developed through collaborative iteration using Claude (Anthropic)
- Inspired by real-world Scrum training facilitation needs
- Built with feedback from workshop participants and trainers
- Special thanks to the agile coaching community

---

## 📞 Support

### Getting Help
- **Documentation**: See `workshop-schema-v6.6.json` for complete schema
- **Examples**: Check `example-workshop-v6.json` for reference
- **Issues**: Open an issue on GitHub
- **Questions**: Contact via LinkedIn

### FAQ

**Q: Can I use this for virtual workshops?**  
A: Yes! Share your screen while facilitating. Speaker notes window on second screen recommended.

**Q: How do I reset the board?**  
A: Click "Reset Board" button in controls (bottom-left). Warning: This clears ALL progress.

**Q: Can multiple people vote simultaneously?**  
A: No, voting is single-facilitator entry. Gather votes verbally and enter them.

**Q: Does this work offline?**  
A: Yes! Once loaded, the application works offline. Images require internet connection unless locally hosted.

**Q: How do I backup my data?**  
A: Export activity log (JSON) and save your workshop file. Both contain complete workshop state.

---

## 📈 Version History

- **v6.6** (Current) - Presentation mode enhancements, break timer improvements
- **v6.5** - ESC key handling fixes, speaker notes window
- **v6.4** - Burndown chart integration
- **v6.2** - Learning objectives and voting system
- **v6.0** - Major refactor with parking lot and break timers
- **v5.0** - Multi-session support and export features
- **v4.0** - Initial release with basic Kanban functionality

---

## 🌟 Star This Repository

If you find this tool useful, please consider starring the repository on GitHub! It helps others discover this project.

---

**Built with ❤️ for trainers, by a trainer**