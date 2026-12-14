/**
 * Online Test Seed Data
 * 6 Categories × 50 Questions = 300 Total Questions
 * Per Category: 20 Easy + 20 Medium + 10 Hard
 */

export const categories = [
  {
    name: 'JavaScript Fundamentals',
    description: 'Core JavaScript concepts, ES6+ features, closures, async programming and best practices',
    passingMarks: 35,
    totalMarks: 50,
    duration: 60,
    isActive: true,
  },
  {
    name: 'React & Frontend Development',
    description: 'React hooks, state management, component lifecycle, JSX and modern frontend patterns',
    passingMarks: 35,
    totalMarks: 50,
    duration: 60,
    isActive: true,
  },
  {
    name: 'Node.js & Backend Development',
    description: 'Node.js runtime, Express.js, REST APIs, middleware, authentication and backend patterns',
    passingMarks: 35,
    totalMarks: 50,
    duration: 60,
    isActive: true,
  },
  {
    name: 'Database & SQL',
    description: 'SQL queries, joins, indexing, MongoDB, database design and normalization',
    passingMarks: 35,
    totalMarks: 50,
    duration: 60,
    isActive: true,
  },
  {
    name: 'Data Structures & Algorithms',
    description: 'Arrays, linked lists, trees, graphs, sorting, searching and time complexity',
    passingMarks: 30,
    totalMarks: 50,
    duration: 90,
    isActive: true,
  },
  {
    name: 'System Design & Architecture',
    description: 'Scalability, design patterns, microservices, caching, load balancing and system architecture',
    passingMarks: 30,
    totalMarks: 50,
    duration: 75,
    isActive: true,
  },
];

// ─────────────────────────────────────────────────────────────
// Helper — build a question object (categoryId injected later)
// ─────────────────────────────────────────────────────────────
const q = (text, options, correctIndex, difficulty, explanation = '') => ({
  text,
  options: options.map((o, i) => ({ text: o, isCorrect: i === correctIndex })),
  difficultyLevel: difficulty,
  marks: difficulty === 'HARD' ? 2 : difficulty === 'MEDIUM' ? 1 : 1,
  isActive: true,
  explanation,
});

// ─────────────────────────────────────────────────────────────
// CATEGORY 1 — JavaScript Fundamentals (20E + 20M + 10H = 50)
// ─────────────────────────────────────────────────────────────
export const javascriptQuestions = [
  // ── EASY ──────────────────────────────────────────────────
  q('What is the output of typeof null?', ['null', 'undefined', 'object', 'number'], 2, 'EASY', 'typeof null returns "object" — a known legacy bug in JS'),
  q('Which keyword declares a block-scoped variable?', ['var', 'let', 'function', 'static'], 1, 'EASY'),
  q('Which method adds an element to the END of an array?', ['shift()', 'unshift()', 'pop()', 'push()'], 3, 'EASY'),
  q('What does === check?', ['Only value', 'Only type', 'Value and type', 'Reference'], 2, 'EASY'),
  q('What is the output of console.log(typeof undefined)?', ['"null"', '"undefined"', '"object"', '"string"'], 1, 'EASY'),
  q('Which method removes the FIRST element from an array?', ['pop()', 'shift()', 'splice()', 'slice()'], 1, 'EASY'),
  q('What is the output of 1 + "2"?', ['3', '"12"', 'NaN', 'Error'], 1, 'EASY'),
  q('Which function converts a string to an integer?', ['toInt()', 'intParse()', 'parseInt()', 'Number.toInt()'], 2, 'EASY'),
  q('How do you write a single-line comment in JavaScript?', ['<!-- -->', '//', '#', '**'], 1, 'EASY'),
  q('What does NaN stand for?', ['Not a Null', 'Not a Number', 'No Active Node', 'Null and None'], 1, 'EASY'),
  q('Which method checks if an array contains a value?', ['has()', 'contains()', 'includes()', 'find()'], 2, 'EASY'),
  q('What is the output of Boolean("")?', ['true', 'false', 'undefined', 'Error'], 1, 'EASY'),
  q('Which method joins array elements into a string?', ['concat()', 'merge()', 'join()', 'combine()'], 2, 'EASY'),
  q('What keyword exits a loop immediately?', ['exit', 'stop', 'return', 'break'], 3, 'EASY'),
  q('What is the output of typeof function(){}?', ['"object"', '"function"', '"undefined"', '"method"'], 1, 'EASY'),
  q('Which method trims whitespace from both ends of a string?', ['clean()', 'strip()', 'trim()', 'clear()'], 2, 'EASY'),
  q('What is the logical AND operator in JavaScript?', ['&', '&&', 'AND', 'and'], 1, 'EASY'),
  q('Which method converts an array to a string?', ['stringify()', 'toString()', 'toStr()', 'asString()'], 1, 'EASY'),
  q('What does the ternary operator look like?', ['if ? else', 'condition ? ifTrue : ifFalse', 'cond :: val', 'value if cond'], 1, 'EASY'),
  q('What is the output of [1,2,3].length?', ['2', '3', '4', 'undefined'], 1, 'EASY'),

  // ── MEDIUM ────────────────────────────────────────────────
  q('What is a closure in JavaScript?', ['A function that closes the browser', 'A function with access to its outer scope variables even after the outer function returns', 'A way to terminate loops', 'A private class method'], 1, 'MEDIUM'),
  q('What is the difference between let and var?', ['No difference', 'let is block-scoped, var is function-scoped', 'var is block-scoped, let is global', 'let cannot be reassigned'], 1, 'MEDIUM'),
  q('What does the spread operator (...) do?', ['Creates rest parameters only', 'Expands iterables into individual elements', 'Multiplies values', 'Throws a syntax error'], 1, 'MEDIUM'),
  q('What is event bubbling?', ['Events fire from child to parent elements', 'Events fire from parent to child', 'Events cancel automatically', 'Events duplicate themselves'], 0, 'MEDIUM'),
  q('What is the purpose of Promise.all()?', ['Run promises one by one', 'Resolve when ALL promises resolve, reject if any rejects', 'Pick the fastest promise', 'Ignore errors'], 1, 'MEDIUM'),
  q('What does Array.prototype.reduce() do?', ['Filters elements', 'Reduces array size', 'Accumulates values to produce a single result', 'Removes duplicates'], 2, 'MEDIUM'),
  q('What is hoisting in JavaScript?', ['Moving assets to CDN', 'Function/variable declarations moved to top of scope before execution', 'Speeding up code', 'Tree shaking'], 1, 'MEDIUM'),
  q('What is the output of [1,2,3].map(x => x * 2)?', ['[1,2,3]', '[2,4,6]', '[3,6,9]', 'undefined'], 1, 'MEDIUM'),
  q('What does async/await do?', ['Synchronously executes all code', 'Makes asynchronous code look synchronous using promises', 'Creates new threads', 'Blocks the event loop'], 1, 'MEDIUM'),
  q('What is destructuring?', ['Deleting objects', 'Extracting values from arrays/objects into variables', 'Breaking code into modules', 'A build tool feature'], 1, 'MEDIUM'),
  q('What is the purpose of Object.freeze()?', ['Optimize memory', 'Make object immutable — no property changes allowed', 'Deep clone an object', 'Convert to string'], 1, 'MEDIUM'),
  q('What is a pure function?', ['A function without console.log', 'No side effects, same input always gives same output', 'A function without parameters', 'A built-in JS function'], 1, 'MEDIUM'),
  q('What is event delegation?', ['Assigning multiple handlers', 'Attaching a single handler to a parent to handle events from children', 'Removing event listeners', 'Triggering events manually'], 1, 'MEDIUM'),
  q('What is optional chaining (?.)?', ['A new loop syntax', 'Safely access nested properties without throwing if intermediate is null/undefined', 'An import syntax', 'A regex feature'], 1, 'MEDIUM'),
  q('What is the nullish coalescing operator (??) ?', ['Returns true if null', 'Returns right-hand value only when left is null or undefined', 'Same as ||', 'Logical AND shorthand'], 1, 'MEDIUM'),
  q('What does Array.from() do?', ['Deep copies arrays', 'Creates an array from array-like or iterable objects', 'Converts arrays to objects', 'Removes duplicates'], 1, 'MEDIUM'),
  q('What is a Symbol in JavaScript?', ['A string alias', 'A unique and immutable primitive value used as object keys', 'A type of number', 'A deprecated feature'], 1, 'MEDIUM'),
  q('What is the difference between forEach and map?', ['forEach returns new array, map does not', 'map returns a new array, forEach returns undefined', 'No difference', 'map is async'], 1, 'MEDIUM'),
  q('What does the in operator do?', ['Checks if a value is in array', 'Checks if a property exists in an object or its prototype chain', 'Loops over values', 'Imports modules'], 1, 'MEDIUM'),
  q('What is tail call optimization?', ['A CSS technique', 'When the last call in a function is a recursive call that can reuse the stack frame', 'A code minification step', 'An ES5 feature'], 1, 'MEDIUM'),

  // ── HARD ──────────────────────────────────────────────────
  q('What is the output of console.log(0.1 + 0.2 === 0.3)?', ['true', 'false', 'NaN', 'Error'], 1, 'HARD', 'Floating-point precision: 0.1+0.2 = 0.30000000000000004'),
  q('What is the Temporal Dead Zone (TDZ)?', ['A timezone bug', 'The period between entering a scope and the let/const declaration being initialized — accessing variable throws ReferenceError', 'A deprecated feature', 'The time before DOMContentLoaded'], 1, 'HARD'),
  q('What is the difference between call(), apply(), and bind()?', ['All the same', 'call/apply invoke immediately (args differ); bind returns a new function', 'bind is deprecated', 'apply is synchronous only'], 1, 'HARD'),
  q('What is a WeakRef?', ['A broken reference', 'A reference that does not prevent garbage collection of the referenced object', 'A type of Proxy', 'A memory leak'], 1, 'HARD'),
  q('Explain how the JavaScript event loop works', ['JS runs on multiple threads', 'Call stack runs synchronous code; async callbacks queued in task queue run when stack is empty', 'Promises are synchronous', 'setTimeout runs immediately'], 1, 'HARD'),
  q('What is a Proxy object?', ['A network proxy', 'An object that intercepts and customizes fundamental operations on another object', 'A type of promise wrapper', 'A design pattern library'], 1, 'HARD'),
  q('What is the output of [] + {}?', ['Error', '"[object Object]"', '{}', 'null'], 1, 'HARD', '[] coerces to "" and {} coerces to "[object Object]"'),
  q('What is a generator function?', ['Generates random numbers', 'A function using function* and yield that can pause and resume execution', 'An arrow function variant', 'A class constructor'], 1, 'HARD'),
  q('What is memoization?', ['Storing data in localStorage', 'Caching function return values so the same inputs avoid recomputation', 'A React hook', 'A database technique'], 1, 'HARD'),
  q('What is the difference between microtasks and macrotasks?', ['No difference', 'Microtasks (Promises, queueMicrotask) run before macrotasks (setTimeout, setInterval) after each task', 'setTimeout is a microtask', 'fetch is a macrotask'], 1, 'HARD'),
];

// ─────────────────────────────────────────────────────────────
// CATEGORY 2 — React & Frontend Development (20E + 20M + 10H)
// ─────────────────────────────────────────────────────────────
export const reactQuestions = [
  // ── EASY ──────────────────────────────────────────────────
  q('What does JSX stand for?', ['Java Syntax Extension', 'JavaScript XML', 'JSON XML', 'JavaScript Extra'], 1, 'EASY'),
  q('Which hook is used for side effects in React?', ['useState', 'useEffect', 'useRef', 'useMemo'], 1, 'EASY'),
  q('Which hook manages local state in a functional component?', ['useEffect', 'useContext', 'useState', 'useReducer'], 2, 'EASY'),
  q('What is a React component?', ['A CSS file', 'A reusable piece of UI that returns JSX', 'A database table', 'An HTML template'], 1, 'EASY'),
  q('How do you pass data from parent to child in React?', ['State', 'Props', 'Context', 'Redux'], 1, 'EASY'),
  q('What does the key prop do in a list?', ['Styles the element', 'Helps React identify which items changed', 'Hides the element', 'Adds an event listener'], 1, 'EASY'),
  q('What is the virtual DOM?', ['A fake browser', 'An in-memory representation of the real DOM', 'A server-side DOM', 'A CSS rendering engine'], 1, 'EASY'),
  q('Which method renders a React app to the DOM?', ['React.render()', 'ReactDOM.render()', 'React.mount()', 'DOM.render()'], 1, 'EASY'),
  q('What is the purpose of React.Fragment?', ['Improves performance', 'Groups elements without adding extra DOM nodes', 'Creates portals', 'Lazy loads components'], 1, 'EASY'),
  q('How do you conditionally render JSX?', ['Using if/else or ternary operator', 'Only with switch', 'Using CSS display:none', 'Only class components can'], 0, 'EASY'),
  q('What is an event handler in React?', ['A lifecycle method', 'A function called when a user interaction occurs', 'A backend endpoint', 'A CSS animation'], 1, 'EASY'),
  q('What does useRef return?', ['A state value', 'A mutable ref object with a .current property', 'A boolean', 'A promise'], 1, 'EASY'),
  q('How do you apply CSS styles inline in JSX?', ['style="color:red"', 'style={{ color: "red" }}', 'className="color:red"', 'css={{ color: "red" }}'], 1, 'EASY'),
  q('What triggers a component re-render?', ['Only props changes', 'Only state changes', 'State or props changes', 'Only parent re-renders'], 2, 'EASY'),
  q('What is the correct way to handle forms in React?', ['Controlled components with useState', 'Direct DOM manipulation', 'Only with Formik', 'Using global variables'], 0, 'EASY'),
  q('What is props.children?', ['The parent component', 'The content between opening and closing component tags', 'A lifecycle method', 'A context value'], 1, 'EASY'),
  q('Which hook accesses context values?', ['useRef', 'useEffect', 'useContext', 'useReducer'], 2, 'EASY'),
  q('What is React.StrictMode?', ['A production build flag', 'A development helper that highlights potential problems', 'A performance mode', 'A type checker'], 1, 'EASY'),
  q('How do you stop event propagation in React?', ['event.stop()', 'event.stopPropagation()', 'event.prevent()', 'return false'], 1, 'EASY'),
  q('What is a controlled component?', ['A component controlled by Redux', 'A form element whose value is controlled by React state', 'A component with no children', 'A pure component'], 1, 'EASY'),

  // ── MEDIUM ────────────────────────────────────────────────
  q('What is the useCallback hook used for?', ['Creating state', 'Memoizing a function so it is not recreated on every render', 'Fetching data', 'Manipulating DOM'], 1, 'MEDIUM'),
  q('What is useMemo used for?', ['Memoizing components', 'Memoizing expensive computed values to avoid recalculation on every render', 'Managing side effects', 'Creating refs'], 1, 'MEDIUM'),
  q('What is code splitting in React?', ['Breaking CSS files', 'Splitting your app into smaller bundles loaded on demand using React.lazy', 'Dividing a component into multiple files', 'A webpack concept only'], 1, 'MEDIUM'),
  q('What is the difference between useEffect with [] and without deps?', ['No difference', 'With [] runs once on mount; without deps runs after every render', 'Without [] only runs on unmount', 'With [] runs every render'], 1, 'MEDIUM'),
  q('What is React.memo?', ['A hook for memory', 'A HOC that prevents re-render if props have not changed', 'A context provider', 'A ref utility'], 1, 'MEDIUM'),
  q('What is the Context API used for?', ['Routing', 'Sharing state across the component tree without prop drilling', 'Fetching data', 'Styling components'], 1, 'MEDIUM'),
  q('What is a Higher-Order Component (HOC)?', ['A component with many children', 'A function that takes a component and returns a new enhanced component', 'A class component', 'A routing utility'], 1, 'MEDIUM'),
  q('What is the purpose of useReducer?', ['Replace useState with complex state logic involving multiple sub-values', 'Reduce bundle size', 'Memoize functions', 'Handle side effects'], 0, 'MEDIUM'),
  q('What is React reconciliation?', ['A conflict resolver', 'The process React uses to diff the virtual DOM and update only necessary real DOM nodes', 'Merging branches', 'A lifecycle phase'], 1, 'MEDIUM'),
  q('What are render props?', ['Props that return JSX', 'A pattern where a component receives a function prop it uses to know what to render', 'Styled components', 'Default props'], 1, 'MEDIUM'),
  q('What is the purpose of React.lazy()?', ['Lazy evaluate props', 'Dynamically import components for code splitting', 'Delay state updates', 'Skip re-renders'], 1, 'MEDIUM'),
  q('What is prop drilling?', ['A performance optimization', 'Passing props through many layers of components that do not need them', 'A React anti-pattern resolver', 'Props validation'], 1, 'MEDIUM'),
  q('What does Suspense do in React?', ['Pauses JS execution', 'Displays a fallback UI while lazy components or async data are loading', 'Prevents re-renders', 'Manages error boundaries'], 1, 'MEDIUM'),
  q('What is the difference between state and props?', ['No difference', 'Props are passed from parent (read-only); state is managed internally (mutable)', 'State comes from parent', 'Props can be mutated'], 1, 'MEDIUM'),
  q('What is an error boundary?', ['A try-catch block', 'A React component that catches JS errors in child components and renders fallback UI', 'A network error handler', 'A type validator'], 1, 'MEDIUM'),
  q('What is the purpose of getDerivedStateFromProps?', ['Fetch data', 'Update state based on prop changes before render', 'Handle errors', 'Optimize rendering'], 1, 'MEDIUM'),
  q('How does batching work in React 18?', ['No batching in 18', 'React 18 batches all state updates (even in async) to minimize re-renders', 'Only synchronous updates batch', 'Batching was removed'], 1, 'MEDIUM'),
  q('What is React Portals?', ['A routing library', 'Renders children into a DOM node outside the parent component hierarchy', 'A state management tool', 'A build utility'], 1, 'MEDIUM'),
  q('What are uncontrolled components?', ['Components that never re-render', 'Components that use refs instead of state to access form values', 'Components without props', 'Deprecated components'], 1, 'MEDIUM'),
  q('What does the flushSync API do?', ['Clears local storage', 'Forces React to flush state updates synchronously inside a callback', 'Syncs state with server', 'A React 16 method'], 1, 'MEDIUM'),

  // ── HARD ──────────────────────────────────────────────────
  q('What is concurrent rendering in React 18?', ['Rendering on multiple CPUs', 'React can pause, interrupt, or abandon renders to keep the UI responsive', 'Server-side rendering', 'Worker thread rendering'], 1, 'HARD'),
  q('What is the useTransition hook?', ['CSS transition hook', 'Marks state updates as non-urgent to keep UI responsive during heavy updates', 'Animates components', 'Handles async data'], 1, 'HARD'),
  q('How do you prevent stale closures in useEffect?', ['Add setState to deps', 'Include all used variables in the dependency array or use useRef for mutable values', 'Use class components', 'Disable linting'], 1, 'HARD'),
  q('What is the difference between useMemo and useCallback?', ['Same thing', 'useMemo memoizes a value; useCallback memoizes a function reference', 'useCallback memoizes values', 'useMemo is deprecated'], 1, 'HARD'),
  q('What causes infinite loops in useEffect?', ['Having no deps array', 'Updating state inside useEffect with a dependency on that same state', 'Using async functions', 'Having too many effects'], 1, 'HARD'),
  q('What is the Fiber architecture?', ['A CSS framework', 'React internals reimplemented to allow incremental rendering and prioritization of work', 'A routing system', 'A build tool'], 1, 'HARD'),
  q('What is hydration in React?', ['Styling with CSS', 'Attaching React event handlers to server-rendered HTML so it becomes interactive', 'Loading images', 'A context technique'], 1, 'HARD'),
  q('What is useDeferredValue?', ['Defers a side effect', 'Returns a deferred version of a value that lags behind for non-urgent renders', 'Memoizes async calls', 'Schedules state updates'], 1, 'HARD'),
  q('How does React handle keys during reconciliation?', ['Keys are only for styling', 'React uses keys to match elements across renders — same key reuses DOM, different key remounts', 'Keys are ignored in production', 'Keys only work in class components'], 1, 'HARD'),
  q('What is the purpose of startTransition?', ['Start CSS animations', 'Wrap non-urgent state updates so urgent updates like typing are not blocked', 'Start a web worker', 'Begin an async fetch'], 1, 'HARD'),
];

// ─────────────────────────────────────────────────────────────
// CATEGORY 3 — Node.js & Backend Development (20E + 20M + 10H)
// ─────────────────────────────────────────────────────────────
export const nodejsQuestions = [
  // ── EASY ──────────────────────────────────────────────────
  q('What is Node.js?', ['A browser', 'A JavaScript runtime built on Chrome V8 engine for server-side code', 'A database', 'A CSS framework'], 1, 'EASY'),
  q('Which module is used to create an HTTP server in Node.js?', ['server', 'net', 'http', 'web'], 2, 'EASY'),
  q('What is npm?', ['Node Package Module', 'Node Process Manager', 'Node Package Manager', 'Node Protocol Manager'], 2, 'EASY'),
  q('Which method is used to read a file in Node.js?', ['fs.read()', 'file.open()', 'fs.readFile()', 'io.read()'], 2, 'EASY'),
  q('What is Express.js?', ['A Node.js database', 'A minimal and flexible Node.js web application framework', 'A testing tool', 'A CSS preprocessor'], 1, 'EASY'),
  q('What is middleware in Express?', ['A database layer', 'A function that has access to req, res, and the next function', 'A type of route', 'A caching layer'], 1, 'EASY'),
  q('What does res.json() do in Express?', ['Reads JSON files', 'Sends a JSON response to the client', 'Parses request body', 'Encrypts data'], 1, 'EASY'),
  q('What is the purpose of package.json?', ['Storing app data', 'Defining project metadata and dependencies', 'Configuring the server', 'Managing database schema'], 1, 'EASY'),
  q('Which command installs dependencies from package.json?', ['npm start', 'npm build', 'npm install', 'npm init'], 2, 'EASY'),
  q('What is the event-driven architecture in Node.js?', ['Procedural execution', 'Operations trigger events that call registered callback handlers', 'Multi-threaded model', 'A design pattern only'], 1, 'EASY'),
  q('What does require() do in Node.js?', ['Requires user login', 'Loads a module into the current file', 'Creates a server', 'Defines a route'], 1, 'EASY'),
  q('What is the difference between GET and POST requests?', ['No difference', 'GET retrieves data; POST sends data to create/update a resource', 'POST retrieves data', 'GET is used for files only'], 1, 'EASY'),
  q('What is JSON?', ['JavaScript Object Node', 'JavaScript Object Notation — a lightweight data format', 'Java Syntax Notation', 'A database format only'], 1, 'EASY'),
  q('What does app.listen() do in Express?', ['Listens for file changes', 'Starts the HTTP server on the specified port', 'Subscribes to events', 'Connects to database'], 1, 'EASY'),
  q('What is a REST API?', ['A sleep API', 'An architectural style using HTTP methods to interact with resources', 'A database query language', 'A JavaScript framework'], 1, 'EASY'),
  q('What is the purpose of .env files?', ['Template files', 'Store environment variables outside source code', 'CSS variables', 'Webpack config'], 1, 'EASY'),
  q('Which HTTP status code means "Not Found"?', ['200', '201', '400', '404'], 3, 'EASY'),
  q('What is CORS?', ['A database protocol', 'Cross-Origin Resource Sharing — allows restricted resources from a different origin', 'A caching strategy', 'A JS feature'], 1, 'EASY'),
  q('What does next() do in Express middleware?', ['Sends the response', 'Passes control to the next middleware or route handler', 'Closes the server', 'Rejects the request'], 1, 'EASY'),
  q('What is the purpose of helmet in Express?', ['Rate limiting', 'Sets security-related HTTP headers', 'Parsing request body', 'Logging requests'], 1, 'EASY'),

  // ── MEDIUM ────────────────────────────────────────────────
  q('What is the Node.js event loop?', ['A for loop in Node', 'The mechanism allowing Node to perform non-blocking I/O despite being single-threaded', 'A debug tool', 'A type of server'], 1, 'MEDIUM'),
  q('What is JWT?', ['JavaScript Web Toolkit', 'JSON Web Token — a compact token for securely transmitting claims', 'Java Web Technology', 'A cookie type'], 1, 'MEDIUM'),
  q('What is the difference between authentication and authorization?', ['No difference', 'Authentication verifies identity; authorization determines what they can access', 'Authorization is first', 'Authentication is role-based'], 1, 'MEDIUM'),
  q('What are streams in Node.js?', ['Video streams only', 'Objects for reading or writing data continuously — useful for large data processing', 'HTTP requests', 'A type of buffer'], 1, 'MEDIUM'),
  q('What is bcrypt used for?', ['Encrypting files', 'Hashing passwords with salting to prevent rainbow table attacks', 'JWT signing', 'Database encryption'], 1, 'MEDIUM'),
  q('What is the difference between PUT and PATCH?', ['No difference', 'PUT replaces the entire resource; PATCH applies partial updates', 'PATCH is deprecated', 'PUT is for files only'], 1, 'MEDIUM'),
  q('What is rate limiting?', ['Measuring API speed', 'Restricting the number of requests a client can make in a time window', 'A caching strategy', 'A database index'], 1, 'MEDIUM'),
  q('What is the purpose of async middleware in Express?', ['Synchronous only', 'Handle async operations (DB calls, etc.) without crashing on unhandled rejections', 'Speed up routes', 'Replace callbacks'], 1, 'MEDIUM'),
  q('What is the difference between process.nextTick() and setImmediate()?', ['Same behavior', 'nextTick runs before I/O events; setImmediate runs after I/O in the check phase', 'setImmediate is deprecated', 'nextTick is slower'], 1, 'MEDIUM'),
  q('What is express-validator used for?', ['Input sanitization only', 'Validating and sanitizing request data', 'Authentication', 'Logging'], 1, 'MEDIUM'),
  q('What is a Buffer in Node.js?', ['An array wrapper', 'A fixed-size chunk of memory for handling binary data', 'A caching object', 'A network packet'], 1, 'MEDIUM'),
  q('What is PM2?', ['A build tool', 'A process manager that keeps Node apps running and handles restarts and clustering', 'An npm alternative', 'A testing framework'], 1, 'MEDIUM'),
  q('What is the purpose of morgan in Express?', ['Error handling', 'HTTP request logging middleware', 'Body parsing', 'Session management'], 1, 'MEDIUM'),
  q('How does clustering work in Node.js?', ['Runs on multiple machines', 'Creates child processes that share the same server port to utilize multiple CPU cores', 'Uses worker threads', 'Duplicates the database'], 1, 'MEDIUM'),
  q('What is a webhook?', ['A type of API key', 'An HTTP callback triggered by an event in another service', 'A caching mechanism', 'A database trigger'], 1, 'MEDIUM'),
  q('What is GraphQL compared to REST?', ['Both are identical', 'GraphQL uses a single endpoint and clients request exactly the data they need', 'REST is deprecated', 'GraphQL is a database'], 1, 'MEDIUM'),
  q('What is the purpose of multer?', ['Request logging', 'Handling multipart/form-data — primarily for file uploads', 'Body JSON parsing', 'Session storage'], 1, 'MEDIUM'),
  q('What is session management?', ['File management', 'Maintaining user state across HTTP requests using cookies or tokens', 'Database transactions', 'Error tracking'], 1, 'MEDIUM'),
  q('What is dependency injection?', ['Installing packages', 'Providing dependencies to a component from outside rather than creating them internally', 'A type of import', 'Module bundling'], 1, 'MEDIUM'),
  q('What is the difference between synchronous and asynchronous file reading in Node?', ['No difference', 'Sync blocks execution; async uses callbacks/promises and does not block', 'Async is slower', 'Sync uses promises'], 1, 'MEDIUM'),

  // ── HARD ──────────────────────────────────────────────────
  q('What is the difference between worker threads and child processes in Node.js?', ['Same thing', 'Worker threads share memory and are lighter; child processes are isolated with separate memory', 'Child processes are deprecated', 'Worker threads cannot access files'], 1, 'HARD'),
  q('How does Node.js handle CPU-intensive tasks?', ['Natively on main thread', 'Offload to worker threads, child processes, or native addons to avoid blocking the event loop', 'Using async/await', 'Using setTimeout'], 1, 'HARD'),
  q('What is backpressure in Node.js streams?', ['Server overload error', 'When a writable stream cannot consume data as fast as a readable stream produces it', 'A network timeout', 'A memory leak pattern'], 1, 'HARD'),
  q('What is the difference between libuv and V8 in Node.js?', ['Both are JS engines', 'V8 executes JS; libuv provides the event loop, async I/O, and thread pool', 'libuv parses JS', 'They are the same'], 1, 'HARD'),
  q('How do you prevent callback hell in Node.js?', ['Use more callbacks', 'Use Promises, async/await, or modularize callbacks', 'Use global variables', 'Avoid async operations'], 1, 'HARD'),
  q('What is the purpose of the cluster module?', ['Group files', 'Fork multiple Node processes to handle load across CPU cores', 'Create microservices', 'Monitor memory'], 1, 'HARD'),
  q('What is N+1 query problem in an API?', ['Having too many routes', 'Fetching a list then making a separate DB query for each item — exponentially slow', 'Using N nested callbacks', 'Having N middleware layers'], 1, 'HARD'),
  q('What are Node.js native addons?', ['Third-party packages', 'C/C++ modules compiled to .node files that can be loaded with require()', 'TypeScript integrations', 'OS-level APIs'], 1, 'HARD'),
  q('What is graceful shutdown in a Node.js server?', ['Crashing with logs', 'Stopping accepting new connections, finishing in-flight requests, then exiting cleanly', 'Restarting with PM2', 'Closing the database only'], 1, 'HARD'),
  q('What is the purpose of the domain module in Node.js?', ['DNS resolution', 'Handle errors from async operations in a centralized error handler (deprecated; use async_hooks or try/catch)', 'URL parsing', 'Clustering'], 1, 'HARD'),
];

// ─────────────────────────────────────────────────────────────
// CATEGORY 4 — Database & SQL (20E + 20M + 10H = 50)
// ─────────────────────────────────────────────────────────────
export const databaseQuestions = [
  // ── EASY ──────────────────────────────────────────────────
  q('What does SQL stand for?', ['Structured Query Language', 'Simple Query Logic', 'Server Query Language', 'Sequential Query Loop'], 0, 'EASY'),
  q('Which SQL command retrieves data from a table?', ['INSERT', 'UPDATE', 'SELECT', 'DELETE'], 2, 'EASY'),
  q('Which SQL command adds a new row to a table?', ['ADD', 'INSERT INTO', 'UPDATE', 'CREATE'], 1, 'EASY'),
  q('What does the WHERE clause do?', ['Groups results', 'Orders results', 'Filters rows based on a condition', 'Joins tables'], 2, 'EASY'),
  q('Which command removes all rows from a table but keeps the structure?', ['DROP TABLE', 'DELETE FROM', 'TRUNCATE', 'REMOVE'], 2, 'EASY'),
  q('What is a PRIMARY KEY?', ['The first column always', 'A column that uniquely identifies each row', 'A foreign key reference', 'An auto-increment field'], 1, 'EASY'),
  q('What is a FOREIGN KEY?', ['A key from another country', 'A field that links to the primary key of another table', 'An encrypted key', 'An index'], 1, 'EASY'),
  q('What does ORDER BY do?', ['Filters rows', 'Sorts query results by a column', 'Groups rows', 'Joins tables'], 1, 'EASY'),
  q('What is the difference between DELETE and DROP?', ['No difference', 'DELETE removes rows; DROP removes the entire table', 'DROP removes rows', 'DELETE removes tables'], 1, 'EASY'),
  q('What does COUNT() do?', ['Sums values', 'Returns number of rows matching a condition', 'Counts tables', 'Averages values'], 1, 'EASY'),
  q('What is a NULL value in SQL?', ['Zero', 'An empty string', 'The absence of a value', 'An error value'], 2, 'EASY'),
  q('What does DISTINCT do in a SELECT statement?', ['Sorts results', 'Returns only unique values', 'Counts distinct rows', 'Filters nulls'], 1, 'EASY'),
  q('Which SQL clause limits the number of returned rows?', ['LIMIT / TOP', 'WHERE', 'HAVING', 'GROUP BY'], 0, 'EASY'),
  q('What is an INDEX in a database?', ['A table of contents doc', 'A data structure that speeds up data retrieval on a column', 'A foreign key', 'A view'], 1, 'EASY'),
  q('What does GROUP BY do?', ['Filters rows', 'Groups rows with same values for aggregate functions', 'Orders results', 'Joins tables'], 1, 'EASY'),
  q('What is MongoDB?', ['A SQL database', 'A NoSQL document database that stores data in BSON/JSON format', 'An in-memory cache', 'A query language'], 1, 'EASY'),
  q('What is a collection in MongoDB?', ['Equivalent to a SQL row', 'Equivalent to a SQL table — a group of documents', 'Equivalent to a database', 'An index type'], 1, 'EASY'),
  q('What is a document in MongoDB?', ['A SQL table', 'A BSON record — equivalent to a SQL row', 'A schema definition', 'A stored procedure'], 1, 'EASY'),
  q('Which SQL keyword is used to combine two tables based on a related column?', ['MERGE', 'COMBINE', 'JOIN', 'UNION'], 2, 'EASY'),
  q('What does AVG() return?', ['Maximum value', 'Minimum value', 'Average of numeric values', 'Sum of values'], 2, 'EASY'),

  // ── MEDIUM ────────────────────────────────────────────────
  q('What is the difference between INNER JOIN and LEFT JOIN?', ['No difference', 'INNER JOIN returns matched rows only; LEFT JOIN returns all left rows plus matched right rows', 'LEFT JOIN is deprecated', 'INNER JOIN returns all rows'], 1, 'MEDIUM'),
  q('What is database normalization?', ['Speeding up queries', 'Organizing data to reduce redundancy and improve integrity (1NF, 2NF, 3NF)', 'Adding indexes', 'Partitioning tables'], 1, 'MEDIUM'),
  q('What is a transaction in SQL?', ['A single query', 'A sequence of operations executed as a unit — all succeed or all fail (ACID)', 'A stored procedure', 'A view'], 1, 'MEDIUM'),
  q('What does HAVING differ from WHERE?', ['No difference', 'WHERE filters rows before aggregation; HAVING filters after GROUP BY', 'HAVING is used without GROUP BY', 'WHERE is used only with joins'], 1, 'MEDIUM'),
  q('What is an ACID transaction?', ['Atomic, Consistent, Isolated, Durable', 'Async, Concurrent, Indexed, Durable', 'Atomic, Concurrent, Instant, Distinct', 'None of the above'], 0, 'MEDIUM'),
  q('What is an N+1 query problem in ORM?', ['Too many joins', 'Fetching a list then N more queries for related data — fixed with eager loading', 'Too many indexes', 'Having N tables'], 1, 'MEDIUM'),
  q('What is a VIEW in SQL?', ['A table backup', 'A virtual table based on a SELECT query', 'A stored procedure', 'An index type'], 1, 'MEDIUM'),
  q('What is the difference between UNION and UNION ALL?', ['No difference', 'UNION removes duplicates; UNION ALL keeps all rows', 'UNION ALL is slower', 'UNION ALL removes duplicates'], 1, 'MEDIUM'),
  q('What is sharding in databases?', ['Indexing strategy', 'Horizontal partitioning of data across multiple servers', 'A backup strategy', 'Read replication'], 1, 'MEDIUM'),
  q('What is the difference between SQL and NoSQL databases?', ['No difference', 'SQL is relational with fixed schema; NoSQL is non-relational with flexible schema', 'NoSQL is older', 'SQL cannot scale'], 1, 'MEDIUM'),
  q('What is a stored procedure?', ['A cached query', 'Precompiled SQL code stored in the database that can be executed by name', 'A view alias', 'A trigger'], 1, 'MEDIUM'),
  q('What is denormalization?', ['Reversing normalization', 'Intentionally adding redundancy to improve read performance', 'Removing indexes', 'Dropping tables'], 1, 'MEDIUM'),
  q('What is the purpose of the EXPLAIN command?', ['List all tables', 'Show the query execution plan to diagnose performance', 'Describe a table schema', 'Count rows'], 1, 'MEDIUM'),
  q('What is a composite index?', ['Multiple indexes on one column', 'An index on multiple columns', 'An index on a view', 'A primary key'], 1, 'MEDIUM'),
  q('What is MongoDB aggregation pipeline?', ['A data import tool', 'A framework for data transformation using stages like $match, $group, $project', 'A schema validator', 'An indexing strategy'], 1, 'MEDIUM'),
  q('What is the CAP theorem?', ['CPU, Array, Process theorem', 'Consistency, Availability, Partition tolerance — distributed systems can guarantee only 2 of 3', 'A caching strategy', 'A database design pattern'], 1, 'MEDIUM'),
  q('What is a database trigger?', ['A scheduled query', 'A procedure automatically executed in response to INSERT, UPDATE, or DELETE events', 'An index update mechanism', 'A foreign key rule'], 1, 'MEDIUM'),
  q('What is the difference between optimistic and pessimistic locking?', ['No difference', 'Optimistic locks only on conflict; pessimistic locks row immediately preventing others', 'Pessimistic is faster', 'Optimistic is deprecated'], 1, 'MEDIUM'),
  q('What is lazy loading vs eager loading in ORMs?', ['Same thing', 'Eager loading fetches relations immediately; lazy loading fetches on first access', 'Lazy loading is always better', 'Eager loading causes N+1'], 1, 'MEDIUM'),
  q('What is a database schema?', ['The data itself', 'The logical blueprint of a database — tables, columns, types, constraints, relationships', 'An index', 'A query plan'], 1, 'MEDIUM'),

  // ── HARD ──────────────────────────────────────────────────
  q('What is MVCC (Multi-Version Concurrency Control)?', ['A backup method', 'A technique where each transaction sees a snapshot of data, allowing concurrent reads without locking', 'A sharding strategy', 'A type of index'], 1, 'HARD'),
  q('What is the difference between B-tree and Hash indexes?', ['No difference', 'B-tree supports range queries; Hash index is O(1) for exact lookups only', 'Hash is deprecated', 'B-tree is for NoSQL only'], 1, 'HARD'),
  q('Explain database replication lag', ['Disk I/O delay', 'The delay between a write on the primary and the same write appearing on a replica', 'Network latency only', 'An index rebuild delay'], 1, 'HARD'),
  q('What is a covering index?', ['An index on all columns', 'An index that contains all columns needed to satisfy a query without touching the main table', 'An index on views', 'A partial index'], 1, 'HARD'),
  q('What is two-phase commit (2PC)?', ['Two-step authentication', 'A distributed transaction protocol ensuring all nodes commit or all rollback', 'A SQL join type', 'A replication strategy'], 1, 'HARD'),
  q('What is the difference between OLTP and OLAP?', ['Same workloads', 'OLTP handles many short transactions; OLAP handles complex analytical queries on large data', 'OLAP is deprecated', 'OLTP is read-only'], 1, 'HARD'),
  q('What is a materialized view?', ['A regular view', 'A view whose result is physically stored and periodically refreshed', 'A temporary table', 'An indexed view only'], 1, 'HARD'),
  q('What is write-ahead logging (WAL)?', ['Logging after writes', 'Changes are written to a log before being applied — ensures durability and crash recovery', 'A backup log', 'An audit trail'], 1, 'HARD'),
  q('What is the difference between a clustered and non-clustered index?', ['No difference', 'Clustered physically orders table data by index key; non-clustered is a separate structure with pointers', 'Non-clustered is deprecated', 'Clustered is for NoSQL only'], 1, 'HARD'),
  q('What is eventual consistency in distributed databases?', ['Data is always consistent', 'Given enough time without updates, all replicas will converge to the same value', 'Data is never consistent', 'Only MongoDB uses it'], 1, 'HARD'),
];

// ─────────────────────────────────────────────────────────────
// CATEGORY 5 — Data Structures & Algorithms (20E + 20M + 10H)
// ─────────────────────────────────────────────────────────────
export const dsaQuestions = [
  // ── EASY ──────────────────────────────────────────────────
  q('What is an array?', ['A key-value store', 'A collection of elements stored at contiguous memory locations', 'A type of linked list', 'A hash map'], 1, 'EASY'),
  q('What is the time complexity of accessing an element in an array by index?', ['O(n)', 'O(log n)', 'O(1)', 'O(n²)'], 2, 'EASY'),
  q('What is a stack?', ['A queue variant', 'A LIFO (Last-In-First-Out) data structure', 'A FIFO data structure', 'A tree type'], 1, 'EASY'),
  q('What is a queue?', ['A stack variant', 'A LIFO data structure', 'A FIFO (First-In-First-Out) data structure', 'A graph type'], 2, 'EASY'),
  q('What is Big O notation?', ['Exact execution time', 'Describes the worst-case growth rate of an algorithm', 'Memory usage only', 'A type of loop'], 1, 'EASY'),
  q('What is the time complexity of linear search?', ['O(1)', 'O(log n)', 'O(n)', 'O(n²)'], 2, 'EASY'),
  q('What is a linked list?', ['An array with links', 'A sequence of nodes where each node stores data and a pointer to the next', 'A type of tree', 'A hash table'], 1, 'EASY'),
  q('What is the time complexity of binary search?', ['O(n)', 'O(n²)', 'O(log n)', 'O(1)'], 2, 'EASY'),
  q('What is recursion?', ['A loop type', 'A function that calls itself with a base case to terminate', 'A sorting algorithm', 'A data structure'], 1, 'EASY'),
  q('What is a hash table?', ['A sorted array', 'A data structure mapping keys to values using a hash function', 'A type of tree', 'A linked list'], 1, 'EASY'),
  q('What is a binary tree?', ['A tree with any number of children', 'A tree where each node has at most 2 children', 'A balanced tree only', 'A complete tree'], 1, 'EASY'),
  q('What is the time complexity of sorting algorithms like Merge Sort?', ['O(n)', 'O(n log n)', 'O(n²)', 'O(log n)'], 1, 'EASY'),
  q('What is bubble sort?', ['A sorting algorithm that uses a stack', 'A simple sort that repeatedly swaps adjacent out-of-order elements', 'A divide-and-conquer sort', 'A recursive sort'], 1, 'EASY'),
  q('Which data structure uses LIFO ordering?', ['Queue', 'Array', 'Stack', 'Linked List'], 2, 'EASY'),
  q('What is DFS?', ['Data File System', 'Depth-First Search — traverses as deep as possible before backtracking', 'Dynamic Function Search', 'Direct File Sort'], 1, 'EASY'),
  q('What is BFS?', ['Binary File Search', 'Breadth-First Search — visits all nodes at current depth before going deeper', 'Block File System', 'Base Function Sort'], 1, 'EASY'),
  q('What is the purpose of a base case in recursion?', ['Improves speed', 'Stops the recursion from running indefinitely', 'Handles errors', 'Allocates memory'], 1, 'EASY'),
  q('What is a palindrome?', ['A prime number', 'A word/number that reads the same forwards and backwards', 'A sorted array', 'A balanced tree'], 1, 'EASY'),
  q('What is the worst-case time complexity of Quick Sort?', ['O(n log n)', 'O(n)', 'O(n²)', 'O(log n)'], 2, 'EASY'),
  q('What is an adjacency list?', ['A sorted list', 'A way to represent a graph using a list of neighbors for each vertex', 'A type of heap', 'An array of edges'], 1, 'EASY'),

  // ── MEDIUM ────────────────────────────────────────────────
  q('What is a balanced binary search tree (BST)?', ['A BST with two levels only', 'A BST where heights of subtrees differ by at most 1 — O(log n) operations', 'A BST sorted by size', 'A complete tree'], 1, 'MEDIUM'),
  q('What is dynamic programming?', ['Programming with dynamic languages', 'Breaking problems into overlapping subproblems and storing results to avoid recomputation', 'A type of recursion', 'Using dynamic arrays'], 1, 'MEDIUM'),
  q('What is the difference between a stack and a queue?', ['No difference', 'Stack is LIFO; Queue is FIFO', 'Queue is LIFO', 'Stack is FIFO'], 1, 'MEDIUM'),
  q('What is memoization in algorithms?', ['Storing in memory randomly', 'Caching results of expensive function calls and returning the cached result for same inputs', 'A type of recursion', 'Using global variables'], 1, 'MEDIUM'),
  q('What is the time complexity of inserting into a hash table (average case)?', ['O(n)', 'O(log n)', 'O(1)', 'O(n²)'], 2, 'MEDIUM'),
  q('What is a min-heap?', ['The smallest data structure', 'A complete binary tree where each parent is smaller than or equal to its children', 'A sorted array', 'A type of BST'], 1, 'MEDIUM'),
  q('What is a trie (prefix tree)?', ['A type of hash table', 'A tree-like data structure for storing strings where nodes represent characters', 'A balanced BST', 'A graph type'], 1, 'MEDIUM'),
  q('What is the sliding window technique?', ['A UI pattern', 'Using a window of fixed or variable size that slides through data to solve subarray/substring problems efficiently', 'A sorting technique', 'A graph traversal'], 1, 'MEDIUM'),
  q('What is two-pointer technique?', ['Using two arrays', 'Using two pointers to iterate through data simultaneously to solve problems in O(n) instead of O(n²)', 'A type of binary search', 'A tree traversal'], 1, 'MEDIUM'),
  q('What is graph cycle detection?', ['Counting graph edges', 'Determining if a path exists that starts and ends at the same vertex', 'Finding the shortest path', 'Topological sorting'], 1, 'MEDIUM'),
  q('What is topological sort?', ['Sorting by size', 'Linear ordering of vertices such that for every edge u→v, u comes before v — only for DAGs', 'Sorting a BST', 'A graph traversal'], 1, 'MEDIUM'),
  q('What is the difference between a tree and a graph?', ['No difference', 'A tree is an acyclic connected graph with N-1 edges; a graph can have cycles and disconnected parts', 'Trees have more edges', 'Graphs cannot be traversed'], 1, 'MEDIUM'),
  q('What is Dijkstra algorithm used for?', ['Sorting arrays', 'Finding the shortest path in a weighted graph with non-negative edges', 'Detecting cycles', 'Topological ordering'], 1, 'MEDIUM'),
  q('What is the time complexity of Merge Sort?', ['O(n²)', 'O(n log n) — always', 'O(n) for sorted arrays', 'O(log n)'], 1, 'MEDIUM'),
  q('What is backtracking?', ['Undoing code changes', 'An algorithmic technique that builds solutions incrementally and abandons paths that cannot lead to a valid solution', 'A type of recursion', 'A graph algorithm'], 1, 'MEDIUM'),
  q('What is the difference between in-order, pre-order, post-order traversal?', ['All produce same output', 'In-order: left-root-right; Pre-order: root-left-right; Post-order: left-right-root', 'Pre-order is deprecated', 'Only in-order is useful'], 1, 'MEDIUM'),
  q('What is a deque (double-ended queue)?', ['A type of stack', 'A data structure allowing insertions and deletions at both ends', 'A priority queue', 'A circular buffer'], 1, 'MEDIUM'),
  q('What is the difference between stable and unstable sorting?', ['No difference', 'Stable sort preserves relative order of equal elements; unstable may not', 'Unstable is faster always', 'Stable sort is deprecated'], 1, 'MEDIUM'),
  q('What is divide and conquer?', ['Breaking code into files', 'Dividing a problem into smaller subproblems, solving independently, then combining results', 'A type of loop', 'A graph algorithm'], 1, 'MEDIUM'),
  q('What is a circular linked list?', ['A broken list', 'A linked list where the last node points back to the first node', 'A doubly linked list', 'A list that loops forever without termination'], 1, 'MEDIUM'),

  // ── HARD ──────────────────────────────────────────────────
  q('What is the time/space complexity of Dijkstra with a min-heap?', ['O(V²) time, O(V) space', 'O((V + E) log V) time, O(V + E) space', 'O(E log E) time only', 'O(V log V) time, O(1) space'], 1, 'HARD'),
  q('What is the difference between DP tabulation and memoization?', ['Same approach', 'Memoization is top-down with recursion+cache; tabulation is bottom-up iteratively', 'Tabulation is recursive', 'Memoization uses more space always'], 1, 'HARD'),
  q('What is the purpose of a segment tree?', ['Storing segments', 'Efficiently answering range queries and updates on an array in O(log n)', 'Graph traversal', 'A balanced BST variant'], 1, 'HARD'),
  q('What is the Knapsack problem?', ['Packing a knapsack', 'An optimization problem: given weights and values, maximize value within a weight limit', 'A graph problem', 'A string problem'], 1, 'HARD'),
  q('What is Floyd-Warshall algorithm?', ['Single-source shortest path', 'All-pairs shortest path algorithm using DP — O(V³)', 'Minimum spanning tree', 'Topological sort'], 1, 'HARD'),
  q('What is a Red-Black tree?', ['A colored tree decoration', 'A self-balancing BST with coloring rules ensuring O(log n) operations', 'A graph type', 'A heap variant'], 1, 'HARD'),
  q('What is the difference between NP, NP-Hard, and NP-Complete?', ['All the same', 'NP: verifiable in poly time; NP-Hard: at least as hard as NP; NP-Complete: in NP and NP-Hard', 'NP is solvable in linear time', 'NP-Hard is easy'], 1, 'HARD'),
  q('What is a Fenwick tree (Binary Indexed Tree)?', ['A balanced BST', 'A data structure for prefix sum queries and point updates in O(log n)', 'A self-balancing tree', 'A graph structure'], 1, 'HARD'),
  q('What is the difference between DFS and BFS in terms of space complexity?', ['Both O(1)', 'DFS O(h) where h is depth; BFS O(w) where w is max width — BFS uses more space for wide graphs', 'BFS is always O(1)', 'DFS is always O(n)'], 1, 'HARD'),
  q('What is the master theorem used for?', ['Sorting algorithms', 'Analyzing the time complexity of divide-and-conquer recurrences T(n)=aT(n/b)+f(n)', 'Graph algorithms', 'Dynamic programming'], 1, 'HARD'),
];

// ─────────────────────────────────────────────────────────────
// CATEGORY 6 — System Design & Architecture (20E + 20M + 10H)
// ─────────────────────────────────────────────────────────────
export const systemDesignQuestions = [
  // ── EASY ──────────────────────────────────────────────────
  q('What is scalability?', ['Code quality', 'The ability of a system to handle increased load by adding resources', 'Security hardening', 'Code refactoring'], 1, 'EASY'),
  q('What is a load balancer?', ['A power supply', 'Distributes incoming traffic across multiple servers', 'A database optimizer', 'A caching layer'], 1, 'EASY'),
  q('What is caching?', ['Saving log files', 'Storing frequently accessed data in fast memory to reduce latency', 'Database backup', 'A proxy server'], 1, 'EASY'),
  q('What is a CDN (Content Delivery Network)?', ['A database type', 'A distributed network of servers that delivers content from the closest location to users', 'A monitoring tool', 'An authentication service'], 1, 'EASY'),
  q('What is the difference between horizontal and vertical scaling?', ['No difference', 'Horizontal adds more machines; vertical adds more power to existing machines', 'Vertical is cheaper', 'Horizontal is not possible'], 1, 'EASY'),
  q('What is a microservices architecture?', ['One large service', 'Structuring an app as a collection of small independent services each with a single responsibility', 'A monolith pattern', 'A database design'], 1, 'EASY'),
  q('What is a monolith architecture?', ['Distributed services', 'A single unified deployable unit containing all application logic', 'A microservice pattern', 'A caching strategy'], 1, 'EASY'),
  q('What is an API Gateway?', ['A database connection', 'A single entry point that routes client requests to appropriate microservices', 'A CDN server', 'A load balancer type'], 1, 'EASY'),
  q('What is high availability (HA)?', ['Fast response time', 'System design ensuring minimal downtime and continuous operation', 'Unlimited storage', 'CPU optimization'], 1, 'EASY'),
  q('What is a message queue?', ['A chat system', 'Asynchronous communication between services using a buffer that holds messages until processed', 'A database queue', 'A REST endpoint'], 1, 'EASY'),
  q('What is the purpose of a reverse proxy?', ['Forward proxy only', 'Sits in front of servers, forwarding requests — provides security, load balancing, caching', 'A type of database', 'A client-side tool'], 1, 'EASY'),
  q('What is redundancy in system design?', ['Duplicate code', 'Having backup components so the system continues working if one fails', 'Extra storage', 'Code repetition'], 1, 'EASY'),
  q('What is latency?', ['Throughput', 'The time taken for a request to travel from client to server and back', 'Bandwidth', 'Error rate'], 1, 'EASY'),
  q('What is throughput?', ['Response time', 'The number of requests a system can handle per unit time', 'Latency measure', 'Error rate'], 1, 'EASY'),
  q('What is a database replica?', ['A backup file', 'A copy of the database used to distribute read load and provide failover', 'An index copy', 'A cached query'], 1, 'EASY'),
  q('What is containerization?', ['Putting code in a box', 'Packaging an application and its dependencies into isolated containers (e.g. Docker)', 'A type of VM', 'A deployment pipeline'], 1, 'EASY'),
  q('What is Kubernetes?', ['A programming language', 'A container orchestration platform that automates deployment, scaling, and management', 'A database', 'A monitoring tool'], 1, 'EASY'),
  q('What is a firewall?', ['A heating system', 'A security system that monitors and controls incoming/outgoing network traffic', 'A type of server', 'A caching layer'], 1, 'EASY'),
  q('What is the purpose of monitoring in production systems?', ['Writing logs only', 'Tracking system health, performance, errors, and alerting on issues in real time', 'Scaling the app', 'Securing the app'], 1, 'EASY'),
  q('What is a single point of failure (SPOF)?', ['A slow component', 'A component whose failure causes the entire system to stop functioning', 'An overloaded server', 'A missing index'], 1, 'EASY'),

  // ── MEDIUM ────────────────────────────────────────────────
  q('What is the CAP theorem and its implications?', ['CPU-Access-Performance', 'A distributed system can guarantee at most 2 of: Consistency, Availability, Partition tolerance', 'A caching strategy', 'A SQL standard'], 1, 'MEDIUM'),
  q('What is eventual consistency?', ['Always consistent', 'Updates propagate to all replicas over time — temporarily stale reads possible', 'No consistency', 'Only for SQL databases'], 1, 'MEDIUM'),
  q('What is the Circuit Breaker pattern?', ['Electrical analogy', 'Stops cascading failures by detecting failures and short-circuiting calls to unhealthy services', 'A retry mechanism', 'A caching strategy'], 1, 'MEDIUM'),
  q('What is the SAGA pattern?', ['A design book', 'Manages distributed transactions across microservices as a sequence of local transactions with compensating actions on failure', 'A caching pattern', 'An authentication pattern'], 1, 'MEDIUM'),
  q('What is event sourcing?', ['Logging events', 'Storing state as a sequence of events rather than current state — the state is derived by replaying events', 'An event bus', 'A pub/sub pattern'], 1, 'MEDIUM'),
  q('What is CQRS?', ['Command Queue Retrieval System', 'Command Query Responsibility Segregation — separate models for reads and writes', 'A caching pattern', 'A microservice type'], 1, 'MEDIUM'),
  q('What is the difference between synchronous and asynchronous communication in microservices?', ['No difference', 'Sync waits for response (REST/gRPC); async sends and continues (queues/events)', 'Async is slower', 'Sync is non-blocking'], 1, 'MEDIUM'),
  q('What is a service mesh?', ['A network cable type', 'An infrastructure layer handling service-to-service communication with features like load balancing, auth, and observability', 'A type of API gateway', 'A logging tool'], 1, 'MEDIUM'),
  q('What is blue-green deployment?', ['Two-colored servers', 'Running two identical environments (blue=live, green=new), switching traffic to green after testing', 'A canary release', 'A rollback strategy'], 1, 'MEDIUM'),
  q('What is a canary deployment?', ['A bird-inspired pattern', 'Gradually rolling out changes to a small subset of users before full deployment', 'Blue-green variant', 'A monolith pattern'], 1, 'MEDIUM'),
  q('What is the difference between Redis and Memcached?', ['Same tool', 'Redis supports data structures, persistence, pub/sub; Memcached is simpler key-value only', 'Memcached is newer', 'Redis is deprecated'], 1, 'MEDIUM'),
  q('What is the Strangler Fig pattern?', ['A plant pattern', 'Gradually replacing a monolith by incrementally adding new microservices until the old system is replaced', 'A database pattern', 'A caching strategy'], 1, 'MEDIUM'),
  q('What is idempotency in APIs?', ['API documentation', 'An operation that produces the same result regardless of how many times it is called (e.g. PUT, DELETE)', 'Response caching', 'Token validation'], 1, 'MEDIUM'),
  q('What is the difference between REST and gRPC?', ['Both are identical', 'REST uses HTTP/JSON; gRPC uses HTTP/2 and Protocol Buffers — gRPC is faster for internal service calls', 'gRPC is deprecated', 'REST uses binary'], 1, 'MEDIUM'),
  q('What is rate limiting and why is it important?', ['Measuring speed', 'Restricting request frequency to prevent abuse, ensure fair usage, and protect backend resources', 'API versioning', 'Error handling'], 1, 'MEDIUM'),
  q('What is a write-through cache?', ['Cache that never writes', 'Data is written to cache and database simultaneously ensuring consistency', 'Write-only cache', 'A Redis feature only'], 1, 'MEDIUM'),
  q('What is the difference between push and pull architecture?', ['No difference', 'Push: server sends updates to clients proactively; Pull: clients request updates from server', 'Pull is deprecated', 'Push is synchronous only'], 1, 'MEDIUM'),
  q('What is observability in distributed systems?', ['Just logging', 'The ability to understand internal state from external outputs — metrics, logs, and traces (3 pillars)', 'Server monitoring only', 'Error tracking only'], 1, 'MEDIUM'),
  q('What is the sidecar pattern?', ['A motorcycle addition', 'Deploying a helper container alongside the main container to provide supporting features', 'A caching pattern', 'A microservice type'], 1, 'MEDIUM'),
  q('What is a bulkhead pattern?', ['A ship bulkhead', 'Isolating system components so a failure in one does not cascade to others', 'A caching strategy', 'A deployment pattern'], 1, 'MEDIUM'),

  // ── HARD ──────────────────────────────────────────────────
  q('How would you design a URL shortener like bit.ly?', ['Simple redirect only', 'Use a base62 encoded ID stored in a key-value store, with caching (Redis), CDN, and a consistent hashing strategy for distribution', 'Use a SQL sequence', 'Hash the URL only'], 1, 'HARD'),
  q('How does consistent hashing work?', ['Even distribution via hash % servers', 'Maps both servers and keys to a ring; a key is served by the next server clockwise — adding/removing servers affects minimal keys', 'A type of load balancing', 'A database sharding type'], 1, 'HARD'),
  q('What is the two-phase commit problem in distributed systems?', ['A slow commit', 'If coordinator crashes after Phase 1, participants are blocked waiting — solved by 3PC or Paxos/Raft', 'A concurrency bug', 'A network partition'], 1, 'HARD'),
  q('How would you design a distributed cache?', ['Single Redis instance', 'Consistent hashing for distribution, replication for HA, TTL for eviction, write-through/write-back strategy, and a cache invalidation protocol', 'LRU cache on each server', 'Database with indexes'], 1, 'HARD'),
  q('What is the difference between strong consistency and eventual consistency in design?', ['No practical difference', 'Strong consistency: every read sees the latest write (expensive); eventual: reads may be stale but system is more available and scalable', 'Strong is always preferred', 'Eventual is not safe'], 1, 'HARD'),
  q('What is backpressure in a distributed system?', ['Server pressure', 'A feedback mechanism where downstream services signal upstream to slow down when overwhelmed', 'CPU overload', 'A caching issue'], 1, 'HARD'),
  q('How does Raft consensus algorithm work?', ['By voting with majority', 'Leader election then log replication: leader receives entries, replicates to followers, commits when majority acknowledge', 'Using blockchain', 'Round-robin assignment'], 1, 'HARD'),
  q('What is the thundering herd problem?', ['Many animals', 'When many processes wake simultaneously to handle a resource and overwhelm the system — solved with jitter, staggered retries, or queue-based approaches', 'A caching pattern', 'A network issue'], 1, 'HARD'),
  q('How do you handle distributed tracing?', ['Server logs only', 'Inject trace IDs propagated across services, collect spans at each service, aggregate in a tracing system like Jaeger or Zipkin', 'Error logging only', 'Using metrics only'], 1, 'HARD'),
  q('What are the trade-offs of microservices vs monolith?', ['Microservices are always better', 'Monolith: simpler dev/deploy, single point of failure. Microservices: independent scaling/deploy, operational complexity, network overhead, distributed system challenges', 'Monolith is obsolete', 'No real trade-offs'], 1, 'HARD'),
];

// ─────────────────────────────────────────────────────────────
// All questions grouped by category name
// ─────────────────────────────────────────────────────────────
export const allQuestionsByCategory = {
  'JavaScript Fundamentals':       javascriptQuestions,
  'React & Frontend Development':  reactQuestions,
  'Node.js & Backend Development': nodejsQuestions,
  'Database & SQL':                databaseQuestions,
  'Data Structures & Algorithms':  dsaQuestions,
  'System Design & Architecture':  systemDesignQuestions,
};
