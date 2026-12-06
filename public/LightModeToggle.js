'use strict';

const e = React.createElement;

class LightModeToggle extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      isLightMode: localStorage.getItem("theme") === "light"
    };
  }

  toggleTheme = () => {
    const newTheme = this.state.isLightMode ? "dark" : "light";
    this.setState({ isLightMode: !this.state.isLightMode });
    document.body.classList.toggle("light-mode", newTheme === "light");
    localStorage.setItem("theme", newTheme);
  };

  componentDidMount() {
    if (localStorage.getItem("theme") === "light") {
      document.body.classList.add("light-mode");
    }
  }

  render() {
    return e(
      'button',
      { onClick: this.toggleTheme },
      this.state.isLightMode ? "Dark Mode" : "Light Mode"
    );
  }
}

const domContainer = document.getElementById('light-dark');
const root = ReactDOM.createRoot(domContainer);
root.render(e(LightModeToggle));
