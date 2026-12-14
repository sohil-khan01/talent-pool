/**
 * Final question bank: exactly 5 categories x 80 questions (32 EASY + 32 MEDIUM + 16 HARD), 1 mark each.
 *
 *   1. Reasoning & Aptitude        80 new questions        (reasoningQuestions.js)
 *   2. MERN Stack                  20 MongoDB + 20 Express new, plus 20 React + 20 Node.js taken
 *                                  from the existing React / Node.js categories
 *   3. Java Programming            existing 50 + 30 new
 *   4. DevOps                      existing 50 (renamed from "Docker & Kubernetes") + 30 new
 *   5. Elasticsearch               existing 50 + 30 new
 */
// The right answer is written first below; options are shuffled with a fixed seed so the
// correct answer is not always "A" and reseeding gives the same paper every time.
let seed = 424242;
const rand = () => {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const q = (text, options, correctIndex, difficultyLevel, explanation = '') => ({
  text,
  options: options
    .map((o, i) => ({ text: o, isCorrect: i === correctIndex }))
    .map((o) => ({ o, k: rand() }))
    .sort((a, b) => a.k - b.k)
    .map(({ o }) => o),
  difficultyLevel,
  marks: 1,
  isActive: true,
  explanation,
});
const E = 'EASY', M = 'MEDIUM', H = 'HARD';

export const FINAL_CATEGORIES = {
  reasoning: {
    name: 'Reasoning & Aptitude',
    description: 'Quantitative aptitude, logical reasoning, verbal reasoning, puzzles and data interpretation',
  },
  mern: {
    name: 'MERN Stack',
    description: 'MongoDB, Express.js, React and Node.js: database, REST APIs, front-end and server-side JavaScript',
  },
  java: {
    name: 'Java Programming',
    description: 'Core Java, OOP, collections, multithreading, JVM internals and Spring Boot basics',
  },
  devops: {
    name: 'DevOps',
    description: 'Docker, Kubernetes, CI/CD, Git, Linux, infrastructure as code, monitoring and deployment strategies',
  },
  elastic: {
    name: 'Elasticsearch',
    description: 'Elasticsearch indexing, queries, aggregations, mappings, cluster management and performance tuning',
  },
};

// ── MongoDB (20 = 8 EASY + 8 MEDIUM + 4 HARD) ────────────────────────────────
export const mongoQuestions = [
  q('What kind of database is MongoDB?', ['Document-oriented NoSQL database', 'Relational database', 'Graph-only database', 'Key-value cache only'], 0, E),
  q('In which format does MongoDB store documents internally?', ['BSON', 'XML', 'CSV', 'YAML'], 0, E, 'BSON is a binary form of JSON with extra types such as Date and ObjectId.'),
  q('Which method inserts a single document into a collection?', ['insertOne()', 'addOne()', 'push()', 'saveRow()'], 0, E),
  q('In MongoDB, a collection is roughly equivalent to a ________ in an SQL database.', ['Table', 'Row', 'Column', 'Index'], 0, E),
  q('Which query operator matches values greater than a given value?', ['$gt', '$greater', '$more', '$gte only'], 0, E),
  q('Which method returns all documents of a collection that match a filter?', ['find()', 'select()', 'get()', 'fetchAll()'], 0, E),
  q('What is the default type of the _id field MongoDB adds to each document?', ['ObjectId', 'Integer counter', 'UUID string', 'Timestamp'], 0, E),
  q('Which shell command lists all databases?', ['show dbs', 'list databases', 'db.list()', 'select databases'], 0, E),
  q('What does the $set update operator do?', ['Sets the value of fields without replacing the whole document', 'Deletes a field', 'Creates an index', 'Sorts the result'], 0, M),
  q('Why are indexes created on a collection?', ['To make queries faster by avoiding full collection scans', 'To encrypt the data', 'To reduce the number of documents', 'To create backups'], 0, M),
  q('Which aggregation stage filters documents, like a find() filter?', ['$match', '$group', '$project', '$unwind'], 0, M),
  q('When is embedding a sub-document usually a better choice than referencing another collection?', ['When the data is read together and has a one-to-few relationship', 'When the child data is shared by thousands of parents', 'When child documents grow without limit', 'When data must never be duplicated'], 0, M),
  q('What does populate() do in Mongoose?', ['Replaces a stored ObjectId reference with the referenced document', 'Fills a collection with dummy data', 'Creates indexes', 'Opens a database connection'], 0, M),
  q('Which method removes every document that matches a filter?', ['deleteMany()', 'removeAll()', 'dropMany()', 'clear()'], 0, M),
  q('What does the $lookup aggregation stage do?', ['Performs a left outer join with another collection', 'Searches text with a regex', 'Sorts documents', 'Limits the number of documents'], 0, M),
  q('What is the purpose of a Mongoose schema?', ['To define the structure, types and validation of documents in a collection', 'To start the MongoDB server', 'To replicate data across servers', 'To compress documents'], 0, M),
  q('In the ESR guideline for compound indexes, what order should the fields follow?', ['Equality, Sort, Range', 'Equality, Range, Sort', 'Sort, Equality, Range', 'Range, Sort, Equality'], 0, H, 'Equality fields first, then sort fields, then range fields.'),
  q('What is a replica set in MongoDB?', ['A group of mongod instances that keep the same data, with one primary and secondaries', 'A set of indexes on one collection', 'A group of shards', 'A backup file format'], 0, H),
  q('What does the shard key decide in a sharded cluster?', ['How documents are distributed across shards', 'Which user may log in', 'Which index is used for _id', 'How passwords are hashed'], 0, H),
  q('Multi-document ACID transactions in MongoDB require:', ['A replica set or a sharded cluster', 'A standalone server only', 'Disabling journaling', 'The MMAPv1 storage engine'], 0, H),
];

// ── Express.js (20 = 8 EASY + 8 MEDIUM + 4 HARD) ─────────────────────────────
export const expressQuestions = [
  q('Which command installs Express into a Node.js project?', ['npm install express', 'node install express', 'express --install', 'npm start express'], 0, E),
  q('Which call creates an Express application?', ['express()', 'new Express()', 'express.create()', 'createApp()'], 0, E),
  q('Which method makes an Express app listen for requests on a port?', ['app.listen()', 'app.start()', 'app.run()', 'app.open()'], 0, E),
  q('Which method defines a route that handles HTTP GET requests?', ['app.get()', 'app.fetch()', 'app.read()', 'app.route.get only'], 0, E),
  q('For the route /users/:id, where is the value of id available?', ['req.params.id', 'req.body.id', 'req.query.id', 'res.params.id'], 0, E),
  q('Which method sends a JSON response?', ['res.json()', 'res.parse()', 'res.object()', 'res.data()'], 0, E),
  q('Which built-in middleware parses JSON request bodies?', ['express.json()', 'express.body()', 'express.parse()', 'express.text() only'], 0, E),
  q('Which built-in middleware serves static files such as images and CSS?', ['express.static()', 'express.files()', 'express.public()', 'express.assets()'], 0, E),
  q('Which method registers a handler for every HTTP method on a path?', ['app.all()', 'app.any()', 'app.use.all()', 'app.every()'], 0, M),
  q('What does calling next() inside a middleware do?', ['Passes control to the next middleware or route handler', 'Ends the response', 'Restarts the server', 'Skips all remaining routes and closes the connection'], 0, M),
  q('How does Express recognise an error-handling middleware?', ['It takes four arguments: (err, req, res, next)', 'It is named errorHandler', 'It is registered with app.error()', 'It returns a Promise'], 0, M),
  q('In the URL /search?name=ali, where is name available?', ['req.query.name', 'req.params.name', 'req.body.name', 'req.headers.name'], 0, M),
  q('What is express.Router() used for?', ['Creating modular, mountable groups of routes', 'Routing network packets', 'Connecting to MongoDB', 'Minifying JavaScript'], 0, M),
  q('Why does the order in which middleware is registered matter?', ['Express runs them in the order they are added, so a route placed after a catch-all may never be reached', 'It does not matter', 'Express sorts them alphabetically', 'Only the last one runs'], 0, M),
  q('Which code sends a 404 status with a JSON body?', ['res.status(404).json({ message: "Not found" })', 'res.send(404).json()', 'res.code(404).json()', 'res.json(404, "Not found").status()'], 0, M),
  q('What problem does the cors middleware solve?', ['It lets a browser app on another origin call your API', 'It compresses responses', 'It hashes passwords', 'It validates JSON'], 0, M),
  q('In Express 4, an error thrown inside an async route handler is not caught automatically. What is the usual fix?', ['Wrap the handler in try/catch (or a wrapper) and pass the error to next(err)', 'Nothing, Express catches it', 'Use var instead of const', 'Call res.end() first'], 0, H, 'Express 4 does not handle rejected promises, so the request hangs unless the error is forwarded.'),
  q('How does app.use("/api", fn) differ from app.get("/api", fn)?', ['use matches every HTTP method and any path starting with /api; get matches only GET /api', 'They are identical', 'use works only for POST', 'get matches every method'], 0, H),
  q('What does app.set("trust proxy", true) do?', ['Makes Express trust X-Forwarded-* headers so req.ip and req.protocol are correct behind a proxy', 'Disables HTTPS', 'Enables CORS', 'Blocks all proxies'], 0, H),
  q('Which HTTP status code should a JWT-protected route return when the token is missing or invalid?', ['401 Unauthorized', '200 OK', '404 Not Found', '500 Internal Server Error'], 0, H, '403 is for an authenticated user who lacks permission.'),
];

// ── Java Programming: 30 more (12 EASY + 12 MEDIUM + 6 HARD) ─────────────────
export const javaExtra = [
  q('Which keyword is used to inherit from a class?', ['extends', 'implements', 'inherits', 'super'], 0, E),
  q('Which class is the parent of all classes in Java?', ['Object', 'Class', 'System', 'Root'], 0, E),
  q('Which loop always executes its body at least once?', ['do-while', 'for', 'while', 'for-each'], 0, E),
  q('What is the size of an int in Java?', ['32 bits', '16 bits', '64 bits', '8 bits'], 0, E),
  q('Which access modifier makes a member visible only inside its own class?', ['private', 'protected', 'public', 'default (package-private)'], 0, E),
  q('Which keyword creates a new object?', ['new', 'create', 'object', 'make'], 0, E),
  q('Which String method returns the number of characters?', ['length()', 'size()', 'count()', 'len()'], 0, E),
  q('What does the break statement do inside a loop?', ['Exits the loop immediately', 'Skips to the next iteration', 'Restarts the loop', 'Ends the program'], 0, E),
  q('At which index does a Java array start?', ['0', '1', '-1', 'It depends on the type'], 0, E),
  q('Which package is imported automatically in every Java file?', ['java.lang', 'java.util', 'java.io', 'java.net'], 0, E),
  q('What is the value of 5 / 2 when both operands are int?', ['2', '2.5', '3', '2.0'], 0, E),
  q('Which keyword is used by a class to implement an interface?', ['implements', 'extends', 'uses', 'interface'], 0, E),
  q('What does the super keyword refer to?', ['The parent class (its members and constructor)', 'The current object', 'The static context', 'The main class'], 0, M),
  q('What is a try-with-resources statement?', ['A try block that automatically closes resources implementing AutoCloseable', 'A try block that retries forever', 'A way to catch all errors', 'A synchronized block'], 0, M),
  q('Which data structure does HashSet use internally?', ['A HashMap', 'A LinkedList', 'A TreeMap', 'An array only'], 0, M),
  q('Which of these classes is a legacy, synchronized List implementation?', ['Vector', 'ArrayList', 'LinkedList', 'CopyOnWriteArraySet'], 0, M),
  q('What is a default method in an interface (Java 8)?', ['A method with a body that implementing classes inherit unless they override it', 'A method that cannot be overridden', 'A private constructor', 'A static field'], 0, M),
  q('What does a static initializer block do?', ['Runs once when the class is loaded', 'Runs for every object created', 'Runs when the program ends', 'Runs on each method call'], 0, M),
  q('What are varargs in Java?', ['A way to pass a variable number of arguments, written as Type... name', 'Variables that never change', 'Arrays that cannot be resized', 'A kind of generic'], 0, M),
  q('What does System.out.println("a" + 1 + 2) print?', ['a12', 'a3', '3a', 'a 12'], 0, M, 'Once the left operand is a String, + concatenates.'),
  q('Which interface can a class implement so that its instances can be run by a Thread?', ['Runnable', 'Callable only', 'Serializable', 'Cloneable'], 0, M),
  q('What is an enum in Java?', ['A special class that defines a fixed set of constants', 'A kind of array', 'A loop construct', 'A package'], 0, M),
  q('What does the instanceof operator do?', ['Tests whether an object is an instance of a given class or interface', 'Creates a new instance', 'Compares two objects for equality', 'Casts an object to another type'], 0, M),
  q('What does the diamond operator <> do when creating a generic object?', ['Lets the compiler infer the type arguments', 'Disables generics', 'Creates a raw type', 'Makes the object immutable'], 0, M),
  q('What does this code print? Integer a = 128, b = 128; System.out.println(a == b);', ['false', 'true', 'Compile error', 'It throws an exception'], 0, H, 'Integer values from -128 to 127 are cached; 128 creates two different objects, so == compares references.'),
  q('A method has try { return 1; } finally { return 2; }. What does it return?', ['2', '1', '3', 'It does not compile'], 0, H, 'The return in finally overrides the earlier return.'),
  q('What is ThreadLocal used for?', ['Giving each thread its own independent copy of a variable', 'Sharing a variable between threads safely', 'Creating daemon threads', 'Locking an object'], 0, H),
  q('How does the G1 garbage collector organise the heap?', ['Into many equal-sized regions that are collected based on how much garbage they hold', 'As one young and one old block only', 'As a single contiguous block', 'Entirely off-heap'], 0, H),
  q('What is the key difference between wait() and sleep()?', ['wait() releases the object monitor; sleep() does not', 'sleep() releases the monitor; wait() does not', 'Both release the monitor', 'Neither can be interrupted'], 0, H),
  q('What is a record in Java 16+?', ['A concise immutable data carrier class with auto-generated accessors, equals, hashCode and toString', 'A database row', 'A log entry', 'A mutable bean'], 0, H),
];

// ── DevOps: 30 more (12 EASY + 12 MEDIUM + 6 HARD) ───────────────────────────
export const devopsExtra = [
  q('What does CI stand for in CI/CD?', ['Continuous Integration', 'Code Inspection', 'Container Image', 'Central Infrastructure'], 0, E),
  q('What does the "D" in CI/CD commonly stand for?', ['Delivery or Deployment', 'Development', 'Debugging', 'Docker'], 0, E),
  q('Which of these is a distributed version control system?', ['Git', 'FTP', 'Jenkins', 'Nginx'], 0, E),
  q('Which command creates a new Git branch and switches to it?', ['git checkout -b <name>', 'git branch -d <name>', 'git new <name>', 'git switch --delete <name>'], 0, E),
  q('Which command shows the state of the working directory and staging area?', ['git status', 'git log', 'git show', 'git diff --stat only'], 0, E),
  q('What is Jenkins?', ['An open-source automation server used for CI/CD pipelines', 'A container runtime', 'A monitoring dashboard', 'A cloud provider'], 0, E),
  q('Which Linux command lists the files in a directory?', ['ls', 'dir -l only', 'show', 'list'], 0, E),
  q('Which Linux command changes file permissions?', ['chmod', 'chown', 'chgrp', 'chdir'], 0, E),
  q('What is Infrastructure as Code (IaC)?', ['Managing and provisioning infrastructure through machine-readable definition files', 'Writing code on servers by hand', 'A type of cloud billing', 'A programming language'], 0, E),
  q('Which tool is widely used for Infrastructure as Code across many cloud providers?', ['Terraform', 'Photoshop', 'Postman', 'Grafana'], 0, E),
  q('What is Prometheus mainly used for?', ['Collecting and storing time-series metrics for monitoring', 'Building container images', 'Managing Git repositories', 'Sending emails'], 0, E),
  q('What is the main goal of DevOps?', ['Bring development and operations together to deliver software faster and more reliably', 'Replace all developers with scripts', 'Remove testing', 'Avoid using the cloud'], 0, E),
  q('What is the main difference between git merge and git rebase?', ['Merge keeps history and adds a merge commit; rebase replays commits on top of another branch for a linear history', 'Merge deletes branches; rebase creates them', 'They are exactly the same', 'Rebase only works on remote branches'], 0, M),
  q('What is a Jenkinsfile?', ['A text file that defines a Jenkins pipeline as code', 'A Jenkins log file', 'A plugin package', 'A user list'], 0, M),
  q('What is Ansible?', ['An agentless configuration-management and automation tool that works over SSH', 'A container orchestrator', 'A version control system', 'A log database'], 0, M),
  q('What does a Terraform state file record?', ['The mapping between your configuration and the real resources it created', 'The list of Git commits', 'Docker image layers', 'Server access logs'], 0, M),
  q('What does terraform plan do?', ['Shows what changes would be made without applying them', 'Destroys all resources', 'Formats the code', 'Uploads the state to Git'], 0, M),
  q('What is a blue-green deployment?', ['Running two identical environments and switching traffic from the old one to the new one', 'Deploying only at night', 'Deploying to two clouds at once', 'Using two Git branches'], 0, M),
  q('What is a canary release?', ['Rolling a new version out to a small share of users first, then increasing it', 'Releasing to all users at once', 'Releasing only to developers', 'Releasing without tests'], 0, M),
  q('What is Grafana mainly used for?', ['Visualising metrics and logs in dashboards', 'Building Docker images', 'Storing source code', 'Provisioning servers'], 0, M),
  q('What does chmod 755 file give?', ['Owner read/write/execute; group and others read/execute', 'Everyone full access', 'Owner read-only', 'No access to others and group'], 0, M),
  q('Why are SSH keys preferred over passwords for server login?', ['They use public-key cryptography, so no password is sent and brute-forcing is impractical', 'They are shorter to type', 'They never expire', 'They work without a network'], 0, M),
  q('What is Helm?', ['A package manager for Kubernetes that installs applications from charts', 'A Linux shell', 'A CI server', 'A Git hosting service'], 0, M),
  q('What is a build artifact in a CI/CD pipeline?', ['A file produced by a build, such as a JAR, binary or Docker image, that is stored and deployed', 'A bug report', 'A branch name', 'A log message'], 0, M),
  q('What is GitOps?', ['Using a Git repository as the single source of truth for infrastructure and deployments, with automated sync', 'Running Git on servers only', 'A Git GUI', 'A way to delete history'], 0, H),
  q('What does it mean for a configuration-management task to be idempotent?', ['Running it many times gives the same end state as running it once', 'It can only run once', 'It runs in parallel', 'It never fails'], 0, H),
  q('What is an SLO?', ['A target value or range for a service level indicator, such as 99.9% availability', 'A server log format', 'A load balancer type', 'A Linux command'], 0, H),
  q('Why use a remote Terraform backend with state locking?', ['To stop two people or pipelines from changing the same state at the same time', 'To make plans faster', 'To avoid writing configuration', 'To encrypt the cloud provider'], 0, H),
  q('What does git bisect do?', ['Uses binary search over the commit history to find the commit that introduced a bug', 'Splits a repository in two', 'Merges two branches', 'Deletes old commits'], 0, H),
  q('What is the main purpose of a service mesh such as Istio?', ['Managing service-to-service traffic, security and observability without changing application code', 'Building container images', 'Storing secrets in Git', 'Replacing the database'], 0, H),
];

// ── Elasticsearch: 30 more (12 EASY + 12 MEDIUM + 6 HARD) ────────────────────
export const elasticExtra = [
  q('In which language is Elasticsearch written?', ['Java', 'Python', 'Go', 'C++'], 0, E),
  q('Which search library is Elasticsearch built on?', ['Apache Lucene', 'Apache Solr only', 'Sphinx', 'Whoosh'], 0, E),
  q('Which HTTP method deletes an index?', ['DELETE', 'GET', 'POST', 'PATCH'], 0, E),
  q('What does GET /_cluster/health return?', ['The health status of the cluster (green, yellow or red) and node/shard counts', 'The list of documents', 'The mapping of an index', 'The Kibana version'], 0, E),
  q('What is a node in Elasticsearch?', ['A single running instance of Elasticsearch that belongs to a cluster', 'A document', 'A field', 'A query'], 0, E),
  q('Which request retrieves a document by its id?', ['GET /<index>/_doc/<id>', 'POST /<index>/_get', 'PUT /<index>/_search', 'DELETE /<index>/<id>'], 0, E),
  q('In which format does Elasticsearch store and return documents?', ['JSON', 'CSV', 'XML only', 'Plain text only'], 0, E),
  q('Since Elasticsearch 7, how many mapping types does an index have?', ['One, _doc', 'Unlimited', 'Two', 'Zero'], 0, E, 'Mapping types were deprecated in 6.x and removed in 7.x.'),
  q('What does the size parameter control in a search request?', ['The number of hits returned (default 10)', 'The index size', 'The shard size', 'The cache size'], 0, E),
  q('What does the from parameter do in a search request?', ['Sets the offset of the first hit to return, used for pagination', 'Sets the source index', 'Sets the sender address', 'Selects the cluster'], 0, E),
  q('What is the main job of the elected master node?', ['Managing cluster-wide state, such as creating or deleting indices and allocating shards', 'Running all searches', 'Storing all documents', 'Serving Kibana'], 0, E),
  q('What does a range query do?', ['Matches documents whose field value falls inside a given range (gt, gte, lt, lte)', 'Splits an index into ranges', 'Counts shards', 'Sorts by distance'], 0, E),
  q('What is the difference between the text and keyword field types?', ['text is analyzed for full-text search; keyword is stored as one exact value for filtering, sorting and aggregations', 'They are identical', 'keyword is analyzed; text is not', 'text is only for numbers'], 0, M),
  q('What does the standard analyzer do to the text "Quick Brown Foxes"?', ['Splits it into lower-cased tokens: quick, brown, foxes', 'Keeps it as one token', 'Removes all vowels', 'Stems it to "fox"'], 0, M),
  q('What does must_not do in a bool query?', ['Excludes documents that match the clause, without affecting the score', 'Requires a match and adds to the score', 'Boosts the score', 'Is optional and only affects ranking'], 0, M),
  q('What does minimum_should_match control?', ['How many of the should clauses must match', 'The minimum shard count', 'The smallest document size', 'The minimum score of the cluster'], 0, M),
  q('What does a terms aggregation do?', ['Groups documents into buckets by the unique values of a field', 'Searches text', 'Deletes duplicates', 'Creates aliases'], 0, M),
  q('What is the purpose of boost in a query?', ['Increasing or decreasing the weight of a clause in the relevance score', 'Making queries run on faster hardware', 'Increasing the shard count', 'Caching the result forever'], 0, M),
  q('What does the _score of a hit represent?', ['How relevant the document is to the query (BM25 by default)', 'The document size', 'The number of shards', 'The index age'], 0, M),
  q('What is an ingest pipeline?', ['A set of processors that transform documents before they are indexed', 'A backup job', 'A search template', 'A Kibana dashboard'], 0, M),
  q('Which index setting cannot be changed after the index is created?', ['number_of_shards (primary shards)', 'number_of_replicas', 'refresh_interval', 'max_result_window'], 0, M),
  q('What does the multi_match query do?', ['Runs the same query text against several fields', 'Matches several indices at once', 'Matches several clusters', 'Merges two documents'], 0, M),
  q('What does the _update API do?', ['Applies a partial update to an existing document', 'Updates the cluster version', 'Replaces the whole index', 'Refreshes the mapping only'], 0, M),
  q('What does the fuzziness option in a match query allow?', ['Matching terms with small spelling differences (edit distance)', 'Random ordering of results', 'Ignoring all filters', 'Matching any document'], 0, M),
  q('Which similarity algorithm has been the default for scoring since Elasticsearch 5.0?', ['BM25', 'TF-IDF', 'Jaccard', 'Cosine only'], 0, H),
  q('What are the phases of Index Lifecycle Management (ILM)?', ['hot, warm, cold, (frozen) and delete', 'create, read, update, delete', 'start, run, stop', 'primary, replica, backup'], 0, H),
  q('Why is deep pagination with from + size a problem, and what is the default limit?', ['Each shard must build and sort from + size hits; index.max_result_window defaults to 10,000', 'It is blocked by the browser', 'It only works on keyword fields', 'There is no limit and no cost'], 0, H),
  q('What does copy_to do in a mapping?', ['Copies a field\'s value into another field so several fields can be searched together', 'Copies an index to another cluster', 'Copies a shard to another node', 'Duplicates a document'], 0, H),
  q('With 3 master-eligible nodes, how many must be available to elect a master?', ['2 (a majority)', '1', '3 (all)', '0'], 0, H, 'A majority (quorum) prevents split-brain.'),
  q('What does the force merge API do, and when should it be used?', ['Reduces the number of segments in shards; best on indices that are no longer written to', 'Forces a shard to move; use on busy indices', 'Deletes old documents; use daily', 'Forces a refresh; use on every write'], 0, H),
];

// ── guard rails: fail before touching the database if a list is mis-sized ────
const mix = (list) => ({
  n: list.length,
  E: list.filter((x) => x.difficultyLevel === E).length,
  M: list.filter((x) => x.difficultyLevel === M).length,
  H: list.filter((x) => x.difficultyLevel === H).length,
});
const expect = (name, list, n, e, m, h) => {
  const got = mix(list);
  if (got.n !== n || got.E !== e || got.M !== m || got.H !== h) {
    throw new Error(`${name}: expected ${n} = ${e}/${m}/${h}, got ${got.n} = ${got.E}/${got.M}/${got.H}`);
  }
  for (const item of list) {
    if (item.options.length !== 4 || item.options.filter((o) => o.isCorrect).length !== 1) throw new Error(`${name}: bad options in "${item.text}"`);
  }
};
expect('mongoQuestions', mongoQuestions, 20, 8, 8, 4);
expect('expressQuestions', expressQuestions, 20, 8, 8, 4);
expect('javaExtra', javaExtra, 30, 12, 12, 6);
expect('devopsExtra', devopsExtra, 30, 12, 12, 6);
expect('elasticExtra', elasticExtra, 30, 12, 12, 6);
