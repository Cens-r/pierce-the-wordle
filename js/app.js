import WordleInput from "./wordle-input.js";
customElements.define("wordle-input", WordleInput);

const answer_container = document.getElementById("answer-container");

// Focus the first input:
const solver = document.getElementById("solver");
solver.inputs[0].focus();

solver.addEventListener("word-entered", async (event) => {
    answer_container.innerHTML = ""; // Clear the word list

    const words = await solver.solve();
    // TODO: Show word count

    if (words.length === 0) {
        solver.on_invalid();
    } else {
        words.forEach(word => {
            const answer = document.createElement("wordle-input");
            answer.setAttribute("readonly", "");
            answer_container.appendChild(answer);
            answer.word = word;
        })
    }
});