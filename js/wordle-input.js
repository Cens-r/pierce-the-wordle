const VALID_WORD_LIST_URL = "https://gist.githubusercontent.com/dracos/dd0668f281e685bad51479e5acaadb93/raw/6bfa15d263d6d5b63840a8e5b64e04b382fdb079/valid-wordle-words.txt"

const LETTER_REGEX = new RegExp("^[A-Z\-]$");
const WILDCARD_CHARACTER = "-";

const WORDLE_TAGS = {
    // Elements:
    CONTAINER: "wordle-container",
    INPUT: "wordle-input",

    // States:
    INPUT_FILLED: "wordle-input-filled",
    CONTAINER_INVALID: "wordle-container-invalid",
    CONTAINER_READONLY: "wordle-container-readonly",
}

const WORDLE_STYLING = `
<style>
    :host {
        --text-color: #f8f8f8;
        --filled-color: #565758;
        --unfilled-color: #3a3a3c;
    }

    * {
        font-family: "Franklin Gothic", sans-serif;
        font-weight: bold;
        font-size: 2vw;
        color: var(--text-color);
    }
    
    .${WORDLE_TAGS.CONTAINER} {
        display: flex;
        justify-content: center;
        align-items: center;
        gap: 5px;
        
        padding: 10px;
        
        background: transparent;
        transition: background-color 0.3s ease;
    }
    
    .${WORDLE_TAGS.INPUT} {
        cursor: inherit;
    
        width: 3vw;
        height: 3vw;
        text-align: center;
    
        background: transparent;
        color: var(--text-color);
        caret-color: transparent;
    
        border: 2px solid;
        border-color: var(--unfilled-color);
    }
    .${WORDLE_TAGS.INPUT}:focus {
        outline: none;
        border-color: var(--text-color) !important;
        border-radius: 10%;
    }
    
    @keyframes size-bounce {
        0% {
            transform: scale(1.1);
        }
        50% {
            transform: scale(0.9);
        }
        100% {
            transform: scale(1);
        }
    }
    .${WORDLE_TAGS.INPUT}.${WORDLE_TAGS.INPUT_FILLED} {
        border-color: var(--filled-color);
        animation: size-bounce 0.1s;
    }
    
    @keyframes shake {
        10%, 90% {
            transform: translateX(-1px);
        }
        20%, 80% {
            transform: translateX(2px);
        }
        30%, 50%, 70% {
            transform: translateX(-4px);
        }
        40%, 60% {
            transform: translateX(4px);
        }
    }
    
    .${WORDLE_TAGS.CONTAINER}.${WORDLE_TAGS.CONTAINER_INVALID} {
        animation: shake 0.5s;
        transform: translate3d(0, 0, 0);
    }
    
    .${WORDLE_TAGS.CONTAINER}.${WORDLE_TAGS.CONTAINER_READONLY}:hover {
        background-color: rgba(205,220,255,0.05);
        border-radius: 5px;
    }
</style>
`

class WordleInput extends HTMLElement {
    static observedAttributes = ["readonly"];
    static validWords = [];

    constructor() {
        super(); // Call the HTMLElement constructor
        // Attributes:
        this.count = 0;
    }

    connectedCallback() {
        const shadow = this.attachShadow({ mode: "closed" });
        const readonly = this.hasAttribute("readonly");

        // Container:
        this.container = document.createElement("div");
        this.container.classList.add(WORDLE_TAGS.CONTAINER);
        this.container.id = this.id;
        if (readonly) {
            this.container.classList.add(WORDLE_TAGS.CONTAINER_READONLY);
        }

        // Inputs:
        this.inputs = [];
        for (let i = 0; i < 5; i++) {
            const input = document.createElement("input");
            if (readonly) {
                input.disabled = true;
            } else {
                input.addEventListener("keydown", (event) => this.on_keydown(event, i));
            }
            input.classList.add(WORDLE_TAGS.INPUT);
            input.type = "text";
            input.maxLength = 1;

            this.inputs[i] = input;
            this.container.appendChild(input);
        }

        shadow.innerHTML = WORDLE_STYLING;
        shadow.appendChild(this.container);
    }

    get word() {
        const cleaned = this.inputs.map(input => (input.value !== "" || input.value !== WILDCARD_CHARACTER) ? input.value : ".")
        return cleaned.join("");
    }
    set word(value) {
        const chars = value.split("");
        if (chars.length === 0) { return; }
        for (let i = 0; i < Math.min(chars.length, 5); i++) {
            const input = this.inputs[i];
            input.value = chars[i];
            input.classList.add(WORDLE_TAGS.INPUT_FILLED);
        }
    }

    async solve() {
        let valid = WordleInput.validWords;
        if (valid.length === 0) {
            // TODO: Properly handle async fetch errors
            valid = await fetch(VALID_WORD_LIST_URL)
                .then(response => {
                    if (!response.ok) { throw new Error(`HTTP request errored with status: ${response.status}`); }
                    return response.text()
                })
            WordleInput.validWords = valid;
        }

        const word = this.word.replaceAll(WILDCARD_CHARACTER, ".");
        const pattern = new RegExp(`^${word}$`, "mgi");

        const matched = valid.match(pattern);
        return matched?.map(word => word.toUpperCase()) ?? [];
    }

    on_invalid() {
        this.container.classList.add(WORDLE_TAGS.CONTAINER_INVALID);
        this.container.addEventListener("animationend", () => {
            this.container.classList.remove(WORDLE_TAGS.CONTAINER_INVALID);
        }, { once: true })
    }

    on_keydown(event, index) {
        event.preventDefault();

        const current = this.inputs[index];
        const key = event.key.toUpperCase();

        if (key === "BACKSPACE") {
            if (current.value.length === 0) {
                const previous = this.inputs[index - 1];
                if (!previous) { return; }
                else if (previous.value !== "") {
                    previous.value = "";
                    previous.classList.remove(WORDLE_TAGS.INPUT_FILLED);
                    this.count--;
                }
                previous.focus();
            } else {
                current.value = "";
                current.classList.remove(WORDLE_TAGS.INPUT_FILLED);
                this.count--;
            }
        } else if (key === "ARROWLEFT" || key === "ARROWRIGHT") {
            const increment = (key === "ARROWLEFT") ? -1 : 1;
            this.inputs[index + increment]?.focus();
        } else if (key === "ENTER") {
            if (
                this.count < 5 ||
                (this.word.match(new RegExp(WILDCARD_CHARACTER, "g"))?.length ?? 0) > 3
            ) {
                this.on_invalid();
            } else {
                if (this.hasAttribute("readonly")) { return; }
                const event = new CustomEvent("word-entered", { detail: { word: this.word } });
                this.dispatchEvent(event);
            }
        } else if (LETTER_REGEX.test(key)) {
            if (current.value.length === 1) { return; }
            current.value = key;
            current.classList.add(WORDLE_TAGS.INPUT_FILLED);
            this.inputs[index + 1]?.focus();
            this.count++;
        }
    }
}

export default WordleInput;