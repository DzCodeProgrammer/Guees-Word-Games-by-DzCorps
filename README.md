# Guess The Word Game

A modern, interactive word guessing game built with HTML, CSS, and JavaScript. Test your vocabulary skills by guessing hidden words with limited attempts!

## Features

- **Multiple Themes**: Choose from Default (Blue), Dark, and Light themes
- **Difficulty Levels**: Easy, Medium, and Hard modes with different guess limits
- **Real-time Clock**: Digital clock display in the top-left corner
- **Falling Circles Animation**: Dynamic background animation for enhanced visual appeal
- **Responsive Design**: Works seamlessly on desktop and mobile devices
- **Persistent Stats**: Game statistics saved in localStorage
- **Accessibility**: ARIA labels and keyboard navigation support
- **Toast Notifications**: User-friendly feedback messages

## How to Play

1. A random word is selected and displayed as blank spaces
2. Type letters on your keyboard to guess the word
3. You have limited guesses based on the difficulty level:
   - Easy: 10 guesses for long words, 8 for short words
   - Medium: 8 guesses for long words, 6 for short words
   - Hard: 6 guesses for long words, 4 for short words
4. Correct letters are revealed in their positions
5. Incorrect letters are shown in the mistakes list
6. Use the "Show Hint" button if you need help
7. Win by guessing all letters before running out of attempts!

## Installation

1. Clone or download this repository
2. Open `index.html` in your web browser
3. Start playing!

## File Structure

```
├── index.html      # Main HTML structure
├── style.css       # Styling and animations
├── index.js        # Game logic and interactivity
├── words-db.js     # Word database and hints
├── README.md       # This file
└── LICENSE         # MIT License
```

## Technologies Used

- **HTML5**: Semantic markup and accessibility features
- **CSS3**: Modern styling with CSS variables, gradients, and animations
- **JavaScript (ES6+)**: Game logic, DOM manipulation, and localStorage

## Browser Support

Works in all modern browsers that support ES6 features and CSS variables.

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Contributing

Feel free to submit issues and enhancement requests!

---

**Enjoy the game!** 🎮
