/**
 * Additional Categories Seed Data
 * 4 New Categories × 50 Questions = 200 Questions
 * Per Category: 20 Easy + 20 Medium + 10 Hard  |  Every question = 1 mark
 */

const q = (text, options, correctIndex, difficulty, explanation = '') => ({
  text,
  options: options.map((o, i) => ({ text: o, isCorrect: i === correctIndex })),
  difficultyLevel: difficulty,
  marks: 1,
  isActive: true,
  explanation,
});

export const newCategories = [
  {
    name: 'Java Programming',
    description: 'Core Java, OOP, collections, multithreading, JVM internals and Spring Boot basics',
    passingMarks: 35,
    totalMarks: 50,
    duration: 60,
    isActive: true,
  },
  {
    name: 'Docker & Kubernetes',
    description: 'Containerization, Docker commands, images, networking, Kubernetes orchestration and deployment',
    passingMarks: 35,
    totalMarks: 50,
    duration: 60,
    isActive: true,
  },
  {
    name: 'Elasticsearch',
    description: 'Elasticsearch indexing, queries, aggregations, mappings, cluster management and performance tuning',
    passingMarks: 35,
    totalMarks: 50,
    duration: 60,
    isActive: true,
  },
  {
    name: 'TypeScript',
    description: 'TypeScript types, interfaces, generics, decorators, type narrowing and advanced patterns',
    passingMarks: 35,
    totalMarks: 50,
    duration: 60,
    isActive: true,
  },
];

// ─────────────────────────────────────────────────────────────
// CATEGORY: Java Programming  (20E + 20M + 10H = 50)
// ─────────────────────────────────────────────────────────────
export const javaQuestions = [
  // ── EASY ──────────────────────────────────────────────────
  q('What is Java?', ['A scripting language', 'A platform-independent, object-oriented programming language', 'A database', 'An operating system'], 1, 'EASY'),
  q('What does JVM stand for?', ['Java Virtual Memory', 'Java Virtual Machine', 'Java Variable Method', 'Java Version Manager'], 1, 'EASY'),
  q('Which keyword is used to create a class in Java?', ['struct', 'object', 'class', 'type'], 2, 'EASY'),
  q('What is the default value of an int variable in Java?', ['null', 'undefined', '0', '-1'], 2, 'EASY'),
  q('Which method is the entry point of a Java program?', ['start()', 'run()', 'init()', 'main()'], 3, 'EASY'),
  q('What does OOP stand for?', ['Object Oriented Program', 'Object Oriented Programming', 'Object Order Processing', 'Open Oriented Programming'], 1, 'EASY'),
  q('Which of these is NOT a Java primitive type?', ['int', 'boolean', 'String', 'char'], 2, 'EASY'),
  q('What is the purpose of the "final" keyword?', ['Ends program execution', 'Makes variable/method/class unchangeable or non-overridable', 'Declares a constant only', 'Marks end of class'], 1, 'EASY'),
  q('What is inheritance in Java?', ['Copying code', 'A class acquiring properties and behaviors of another class', 'Creating objects', 'Method overloading'], 1, 'EASY'),
  q('What is an interface in Java?', ['A concrete class', 'A blueprint with abstract methods that classes must implement', 'A type of variable', 'A design pattern'], 1, 'EASY'),
  q('What does "public static void main" mean?', ['A regular method', 'Public=accessible everywhere, static=no object needed, void=no return, main=entry point', 'A constructor', 'An abstract method'], 1, 'EASY'),
  q('What is the difference between == and .equals() for Strings?', ['No difference', '== compares references; .equals() compares content', '.equals() compares references', '== compares content'], 1, 'EASY'),
  q('What is a constructor?', ['A destructor method', 'A special method called when an object is created to initialize it', 'A static method', 'An abstract method'], 1, 'EASY'),
  q('Which collection does NOT allow duplicates?', ['ArrayList', 'LinkedList', 'Set', 'Vector'], 2, 'EASY'),
  q('What is autoboxing in Java?', ['Packaging code', 'Automatic conversion between primitive types and their wrapper classes', 'Array resizing', 'Type casting'], 1, 'EASY'),
  q('What is the purpose of the "static" keyword?', ['Makes variable final', 'Belongs to class rather than instances — shared across all objects', 'Hides the method', 'Prevents inheritance'], 1, 'EASY'),
  q('What is method overloading?', ['Overriding a parent method', 'Multiple methods with same name but different parameters in same class', 'Two classes with same method', 'Using super()'], 1, 'EASY'),
  q('Which keyword is used to handle exceptions?', ['catch only', 'try-catch-finally', 'error', 'handle'], 1, 'EASY'),
  q('What does the "this" keyword refer to in Java?', ['Parent class', 'The current instance of the class', 'Static method', 'Super class'], 1, 'EASY'),
  q('What is a package in Java?', ['A ZIP file', 'A namespace that organizes related classes and interfaces', 'A type of class', 'An import statement'], 1, 'EASY'),

  // ── MEDIUM ────────────────────────────────────────────────
  q('What is the difference between ArrayList and LinkedList?', ['No difference', 'ArrayList uses dynamic array (fast random access); LinkedList uses doubly linked nodes (fast insert/delete)', 'LinkedList is faster always', 'ArrayList is deprecated'], 1, 'MEDIUM'),
  q('What is the difference between abstract class and interface?', ['No difference', 'Abstract class can have state/concrete methods; interface (pre-Java 8) only abstract methods — class can implement multiple interfaces', 'Interface can have constructors', 'Abstract class cannot be extended'], 1, 'MEDIUM'),
  q('What is polymorphism?', ['One class', 'The ability of an object to take many forms — method overriding enables runtime polymorphism', 'Multiple inheritance', 'A design pattern'], 1, 'MEDIUM'),
  q('What is the difference between HashMap and Hashtable?', ['No difference', 'HashMap is not synchronized and allows null keys; Hashtable is synchronized and does not allow null', 'Hashtable is faster', 'HashMap is deprecated'], 1, 'MEDIUM'),
  q('What is the Java Memory Model (Heap vs Stack)?', ['Both same', 'Stack: local variables and call frames (per thread); Heap: objects allocated dynamically (shared)', 'Heap is per thread', 'Stack stores objects'], 1, 'MEDIUM'),
  q('What is a checked vs unchecked exception?', ['No difference', 'Checked must be declared/caught at compile time; unchecked (RuntimeException) need not be declared', 'Unchecked must be caught', 'Checked are ignored'], 1, 'MEDIUM'),
  q('What is the purpose of the Comparable interface?', ['Comparing objects to null', 'Define natural ordering of objects via compareTo() used by sorting methods', 'Cloning objects', 'Serializing objects'], 1, 'MEDIUM'),
  q('What is a lambda expression in Java?', ['A Greek letter', 'A short anonymous function introduced in Java 8: (args) -> expression', 'A new class type', 'A type of loop'], 1, 'MEDIUM'),
  q('What is the Stream API in Java 8?', ['File streaming only', 'A declarative API for processing sequences of elements with operations like filter, map, reduce', 'A network API', 'A database query tool'], 1, 'MEDIUM'),
  q('What is the difference between synchronized method and block?', ['No difference', 'Synchronized method locks the entire object; synchronized block locks only the specified object for a smaller critical section', 'Blocks are deprecated', 'Method lock is faster'], 1, 'MEDIUM'),
  q('What is the volatile keyword in Java?', ['Makes variable constant', 'Ensures a variable is read/written directly from main memory — prevents thread caching issues', 'Marks a deprecated field', 'Makes field serializable'], 1, 'MEDIUM'),
  q('What is the purpose of Optional in Java 8?', ['Replace all null checks', 'A container that may or may not contain a value — avoids NullPointerException', 'A new collection type', 'A functional interface'], 1, 'MEDIUM'),
  q('What is the difference between String, StringBuilder, and StringBuffer?', ['All same', 'String is immutable; StringBuilder is mutable and not thread-safe; StringBuffer is mutable and thread-safe', 'StringBuilder is immutable', 'StringBuffer is deprecated'], 1, 'MEDIUM'),
  q('What is method overriding?', ['Same as overloading', 'Child class provides specific implementation for a method already defined in the parent class', 'Using final methods', 'Static method replacement'], 1, 'MEDIUM'),
  q('What is the purpose of the transient keyword?', ['Mark method async', 'Prevents a field from being serialized', 'Make field volatile', 'Mark field as final'], 1, 'MEDIUM'),
  q('What is a functional interface?', ['An interface with many methods', 'An interface with exactly one abstract method — used with lambda expressions', 'An interface without methods', 'A concrete interface'], 1, 'MEDIUM'),
  q('What is the Iterator pattern in Java?', ['A type of loop', 'Provides a way to sequentially access elements of a collection without exposing its underlying structure', 'An abstract class', 'A design pattern for creation'], 1, 'MEDIUM'),
  q('What is garbage collection in Java?', ['Manual memory cleanup', 'Automatic process of reclaiming heap memory occupied by objects no longer referenced', 'Deleting files', 'Clearing variables'], 1, 'MEDIUM'),
  q('What is the difference between throw and throws?', ['No difference', 'throw explicitly throws an exception; throws declares checked exceptions a method might throw', 'throws is used inside method', 'throw is used in declaration'], 1, 'MEDIUM'),
  q('What is the Collections utility class?', ['The Collection interface', 'A class with static utility methods for collections: sort, shuffle, reverse, binarySearch, etc.', 'An abstract class', 'A type of List'], 1, 'MEDIUM'),

  // ── HARD ──────────────────────────────────────────────────
  q('What is the difference between JVM, JRE, and JDK?', ['All same', 'JVM runs bytecode; JRE = JVM + libraries; JDK = JRE + compiler + tools for development', 'JDK is for running only', 'JRE includes compiler'], 1, 'HARD'),
  q('What is the double-checked locking pattern?', ['Locking twice', 'A singleton pattern that uses volatile + two null checks to avoid synchronization overhead after initialization', 'A deadlock pattern', 'A thread pool pattern'], 1, 'HARD'),
  q('What is happens-before in Java Memory Model?', ['Sequential execution guarantee', 'A guarantee that memory writes by one action are visible to another specific action — basis of Java concurrency', 'A thread scheduling rule', 'A deadlock prevention'], 1, 'HARD'),
  q('What is ClassLoader in Java?', ['A class importer', 'Part of JVM that loads class files at runtime — Bootstrap, Extension, and Application classloaders form a hierarchy', 'A reflection tool', 'A compilation tool'], 1, 'HARD'),
  q('What is the difference between ConcurrentHashMap and SynchronizedMap?', ['No difference', 'ConcurrentHashMap uses segment-level locking (better concurrency); SynchronizedMap locks entire map on every operation', 'SynchronizedMap is faster', 'ConcurrentHashMap is deprecated'], 1, 'HARD'),
  q('What is the Fork/Join framework?', ['A thread pool', 'A framework for parallel execution using divide-and-conquer with work-stealing to utilize all CPU cores', 'A file processing tool', 'An async framework'], 1, 'HARD'),
  q('What is reflection in Java?', ['Mirroring objects', 'The ability to inspect and modify class structure, methods, and fields at runtime', 'A design pattern', 'A type of inheritance'], 1, 'HARD'),
  q('What is the difference between Comparable and Comparator?', ['Same interface', 'Comparable defines natural order in the class (compareTo); Comparator is external and allows multiple orderings', 'Comparator is deprecated', 'Comparable is external'], 1, 'HARD'),
  q('What is a PhantomReference in Java?', ['A null reference', 'The weakest reference type — object is enqueued after finalization but before memory is reclaimed, used for cleanup actions', 'A type of WeakReference', 'A cached reference'], 1, 'HARD'),
  q('Explain Java\'s type erasure for generics', ['Generics kept at runtime', 'Generic type information is removed at compile time and replaced with Object/bounds — generics are compile-time only', 'Generics slow down code', 'A runtime feature'], 1, 'HARD'),
];

// ─────────────────────────────────────────────────────────────
// CATEGORY: Docker & Kubernetes  (20E + 20M + 10H = 50)
// ─────────────────────────────────────────────────────────────
export const dockerQuestions = [
  // ── EASY ──────────────────────────────────────────────────
  q('What is Docker?', ['A programming language', 'A platform for developing, shipping, and running applications in containers', 'A cloud provider', 'A database'], 1, 'EASY'),
  q('What is a Docker container?', ['A virtual machine', 'A lightweight, standalone executable package that includes everything needed to run an application', 'A Docker image', 'A registry'], 1, 'EASY'),
  q('What is a Docker image?', ['A running container', 'A read-only template used to create containers', 'A Dockerfile', 'A virtual machine snapshot'], 1, 'EASY'),
  q('What is a Dockerfile?', ['A Docker configuration file', 'A text file with instructions to build a Docker image', 'A container log file', 'A registry config'], 1, 'EASY'),
  q('Which command builds a Docker image?', ['docker run', 'docker start', 'docker build', 'docker create'], 2, 'EASY'),
  q('Which command runs a Docker container?', ['docker start', 'docker build', 'docker run', 'docker exec'], 2, 'EASY'),
  q('Which command lists all running containers?', ['docker images', 'docker ps', 'docker list', 'docker show'], 1, 'EASY'),
  q('What is Docker Hub?', ['A local registry', 'A cloud-based registry for storing and sharing Docker images', 'A Docker command', 'A container network'], 1, 'EASY'),
  q('What is the purpose of the EXPOSE instruction in a Dockerfile?', ['Opens firewall ports', 'Documents which port the container listens on at runtime', 'Publishes ports to the host', 'Sets environment variables'], 1, 'EASY'),
  q('What does the FROM instruction do in a Dockerfile?', ['Sets the working directory', 'Specifies the base image for the build', 'Copies files', 'Runs a command'], 1, 'EASY'),
  q('What is a Docker volume?', ['A container memory limit', 'Persistent storage that exists outside containers and can be shared between them', 'A container network', 'An image layer'], 1, 'EASY'),
  q('What is the difference between CMD and ENTRYPOINT in a Dockerfile?', ['No difference', 'ENTRYPOINT sets the default executable; CMD provides default arguments that can be overridden', 'CMD is mandatory', 'ENTRYPOINT is deprecated'], 1, 'EASY'),
  q('What is Kubernetes?', ['A Docker alternative', 'An open-source container orchestration platform for automating deployment, scaling, and management', 'A container registry', 'A monitoring tool'], 1, 'EASY'),
  q('What is a Kubernetes Pod?', ['A node in K8s', 'The smallest deployable unit in K8s — one or more containers that share network and storage', 'A service', 'A deployment'], 1, 'EASY'),
  q('What is a Kubernetes Deployment?', ['A Pod alias', 'A declarative way to manage a set of replica Pods with rolling updates and rollbacks', 'A service type', 'A config file'], 1, 'EASY'),
  q('What is a Kubernetes Service?', ['A Pod replacement', 'An abstraction that exposes a set of Pods as a network service with a stable IP', 'A namespace', 'A node type'], 1, 'EASY'),
  q('What is the purpose of kubectl?', ['A K8s dashboard', 'The command-line tool for interacting with Kubernetes clusters', 'A container runtime', 'A monitoring agent'], 1, 'EASY'),
  q('What is a Kubernetes Namespace?', ['A node group', 'A virtual cluster within a K8s cluster used to isolate resources', 'A type of Pod', 'A network policy'], 1, 'EASY'),
  q('Which command pulls a Docker image from a registry?', ['docker fetch', 'docker download', 'docker pull', 'docker get'], 2, 'EASY'),
  q('What does docker-compose do?', ['Builds images only', 'Defines and runs multi-container Docker applications using a YAML config file', 'Manages registries', 'Monitors containers'], 1, 'EASY'),

  // ── MEDIUM ────────────────────────────────────────────────
  q('What is the difference between COPY and ADD in a Dockerfile?', ['No difference', 'COPY just copies files; ADD also supports URL downloads and automatic tar extraction', 'ADD is deprecated', 'COPY supports URLs'], 1, 'MEDIUM'),
  q('What is a multi-stage Docker build?', ['Building on multiple machines', 'Using multiple FROM statements to separate build and production environments — reduces final image size', 'Parallel building', 'A registry feature'], 1, 'MEDIUM'),
  q('What is Docker networking?', ['Internet connection', 'Docker network drivers (bridge, host, overlay, none) controlling how containers communicate', 'A firewall rule', 'Port forwarding only'], 1, 'MEDIUM'),
  q('What is the difference between EXPOSE and -p in Docker?', ['Same thing', 'EXPOSE documents the port in the image; -p (publish) actually maps container port to host port at runtime', 'EXPOSE opens the port', '-p is optional'], 1, 'MEDIUM'),
  q('What is a Kubernetes ConfigMap?', ['A container config', 'Stores non-sensitive configuration data as key-value pairs, injected into Pods as env vars or files', 'A type of Secret', 'A deployment config'], 1, 'MEDIUM'),
  q('What is a Kubernetes Secret?', ['A ConfigMap variant', 'Stores sensitive data (passwords, tokens, keys) in base64-encoded form for use by Pods', 'A namespace setting', 'An encrypted volume'], 1, 'MEDIUM'),
  q('What is a Kubernetes ReplicaSet?', ['A single Pod', 'Ensures a specified number of identical Pod replicas are running at all times', 'A deployment type', 'A service type'], 1, 'MEDIUM'),
  q('What is a Kubernetes Ingress?', ['A network entry', 'Manages external HTTP/HTTPS access to services using routing rules — acts as reverse proxy/load balancer', 'A type of Service', 'A network policy'], 1, 'MEDIUM'),
  q('What is a DaemonSet in Kubernetes?', ['A background service', 'Ensures a copy of a Pod runs on every (or selected) node — used for log agents, monitoring, etc.', 'A cron job', 'A deployment variant'], 1, 'MEDIUM'),
  q('What is a StatefulSet in Kubernetes?', ['A Deployment variant', 'Manages stateful applications — provides stable network identity and persistent storage per Pod', 'A DaemonSet variant', 'A ReplicaSet with persistence'], 1, 'MEDIUM'),
  q('What is container layer caching in Docker builds?', ['Saving containers', 'Each Dockerfile instruction creates a layer — Docker reuses cached layers if the instruction and context have not changed', 'A registry feature', 'A volume feature'], 1, 'MEDIUM'),
  q('What is the difference between docker stop and docker kill?', ['No difference', 'docker stop sends SIGTERM (graceful); docker kill sends SIGKILL (immediate termination)', 'docker kill is safer', 'docker stop is immediate'], 1, 'MEDIUM'),
  q('What is a Kubernetes Horizontal Pod Autoscaler (HPA)?', ['Manual scaling', 'Automatically scales Pod replicas based on CPU/memory metrics or custom metrics', 'A node scaler', 'A deployment config'], 1, 'MEDIUM'),
  q('What is the purpose of a liveness probe in Kubernetes?', ['Performance monitoring', 'Checks if a container is alive — restarts it if the check fails', 'Load balancing check', 'A startup check only'], 1, 'MEDIUM'),
  q('What is the purpose of a readiness probe?', ['Container restart', 'Checks if a container is ready to receive traffic — removes from Service endpoints if failing', 'A liveness check', 'A health dashboard'], 1, 'MEDIUM'),
  q('What is Docker layer architecture?', ['Container networking', 'Images are built as stacked read-only layers; containers add a thin writable layer on top', 'A file system type', 'A registry feature'], 1, 'MEDIUM'),
  q('What is the difference between bridge and host Docker network modes?', ['Same mode', 'Bridge isolates container on virtual network with NAT; host shares the host network namespace directly', 'Host is more isolated', 'Bridge is deprecated'], 1, 'MEDIUM'),
  q('What is a Kubernetes Job vs CronJob?', ['Same thing', 'Job runs a task to completion once; CronJob runs a Job on a schedule (like cron expressions)', 'CronJob is one-time', 'Jobs run forever'], 1, 'MEDIUM'),
  q('What is taint and toleration in Kubernetes?', ['A bug type', 'Taints prevent Pods from scheduling on a node; tolerations allow specific Pods to override taints', 'A network policy', 'A storage class'], 1, 'MEDIUM'),
  q('What is the .dockerignore file?', ['A blacklist file', 'Specifies files and directories to exclude from Docker build context — reduces image size and build time', 'A security config', 'A docker-compose config'], 1, 'MEDIUM'),

  // ── HARD ──────────────────────────────────────────────────
  q('What is container runtime interface (CRI) in Kubernetes?', ['Docker only', 'A plugin interface allowing K8s to use different container runtimes (containerd, CRI-O, Docker) interchangeably', 'A network interface', 'A storage interface'], 1, 'HARD'),
  q('What is etcd in Kubernetes?', ['A container', 'A distributed, strongly consistent key-value store used as K8s backing store for all cluster data', 'A monitoring tool', 'A scheduler'], 1, 'HARD'),
  q('What is the Kubernetes control plane?', ['The worker nodes', 'Components managing cluster state: API server, etcd, scheduler, controller manager — they make global decisions', 'The network layer', 'The storage layer'], 1, 'HARD'),
  q('What is a Kubernetes Operator?', ['A human admin', 'A method to extend K8s using custom controllers and CRDs to manage complex stateful applications', 'A type of Pod', 'A CLI tool'], 1, 'HARD'),
  q('What is Pod Disruption Budget (PDB)?', ['A resource limit', 'Ensures a minimum number of Pods remain available during voluntary disruptions like node drains or rolling updates', 'A scaling policy', 'A network policy'], 1, 'HARD'),
  q('What is the difference between overlay2 and devicemapper storage drivers in Docker?', ['No difference', 'overlay2 uses union filesystem for efficient layer sharing (default, recommended); devicemapper uses block devices (older, more complex)', 'devicemapper is faster', 'overlay2 is deprecated'], 1, 'HARD'),
  q('What is K8s admission controller?', ['A login system', 'A plugin that intercepts API requests after authentication/authorization to validate or mutate objects before persistence', 'A scheduler plugin', 'A network policy enforcer'], 1, 'HARD'),
  q('What is a sidecar container pattern in Kubernetes?', ['A helper process', 'A container running alongside the main container in the same Pod sharing lifecycle, network, and storage — used for logging, proxy, config reload', 'A daemonset', 'An init container'], 1, 'HARD'),
  q('How does Kubernetes rolling update work?', ['Restart all at once', 'Incrementally replaces old Pods with new ones (maxUnavailable, maxSurge) ensuring no downtime', 'Blue-green only', 'Manual update required'], 1, 'HARD'),
  q('What is CNI (Container Network Interface)?', ['A Docker command', 'A specification and plugins for configuring container networking — Kubernetes uses CNI plugins like Calico, Flannel, Cilium', 'A storage interface', 'A container runtime'], 1, 'HARD'),
];

// ─────────────────────────────────────────────────────────────
// CATEGORY: Elasticsearch  (20E + 20M + 10H = 50)
// ─────────────────────────────────────────────────────────────
export const elasticsearchQuestions = [
  // ── EASY ──────────────────────────────────────────────────
  q('What is Elasticsearch?', ['A SQL database', 'A distributed, RESTful search and analytics engine built on Apache Lucene', 'A message queue', 'A cache store'], 1, 'EASY'),
  q('What is an index in Elasticsearch?', ['A database index', 'A collection of documents with similar characteristics — equivalent to a database table', 'A query type', 'A mapping type'], 1, 'EASY'),
  q('What is a document in Elasticsearch?', ['A PDF file', 'A JSON object — the basic unit of information that can be indexed', 'An index type', 'A shard'], 1, 'EASY'),
  q('What is a shard in Elasticsearch?', ['A broken index', 'A single Lucene instance — an index is split into shards distributed across nodes', 'A replica', 'A document type'], 1, 'EASY'),
  q('What is the difference between a primary shard and a replica shard?', ['No difference', 'Primary handles writes; replica is a copy for fault tolerance and read scaling', 'Replica handles writes', 'Primary is a backup'], 1, 'EASY'),
  q('Which HTTP method is used to index (create/replace) a document in ES?', ['POST only', 'GET', 'PUT (or POST)', 'PATCH'], 2, 'EASY'),
  q('What is the Elasticsearch REST API base port?', ['8080', '3000', '9200', '5601'], 2, 'EASY'),
  q('What is Kibana?', ['An ES database', 'A visualization and management UI for Elasticsearch data', 'A data ingestion tool', 'A query language'], 1, 'EASY'),
  q('What is Logstash?', ['An ES plugin', 'A data processing pipeline for ingesting, transforming, and sending data to Elasticsearch', 'A visualization tool', 'A monitoring agent'], 1, 'EASY'),
  q('What does the _search endpoint do?', ['Returns a document by ID', 'Executes a search query against an index', 'Creates an index', 'Deletes documents'], 1, 'EASY'),
  q('What is a mapping in Elasticsearch?', ['A URL path', 'The schema definition of an index — defines field names, types, and analysis settings', 'A type of query', 'A shard allocation rule'], 1, 'EASY'),
  q('What is the purpose of the _id field in Elasticsearch?', ['A sequence number', 'Uniquely identifies a document within an index', 'The primary shard number', 'A routing key'], 1, 'EASY'),
  q('What is the ELK stack?', ['A tech company', 'Elasticsearch + Logstash + Kibana — a popular log analysis and visualization platform', 'A cloud service', 'A database cluster'], 1, 'EASY'),
  q('What is a full-text search?', ['Searching file names', 'Searching through the entire content of text, analyzing and ranking by relevance', 'An exact match search', 'A range search'], 1, 'EASY'),
  q('Which query type finds documents where a field contains an exact term?', ['match query', 'term query', 'range query', 'fuzzy query'], 1, 'EASY'),
  q('What does the match query do in Elasticsearch?', ['Exact match only', 'Analyzes the query text and searches for analyzed tokens — standard full-text search', 'Range matching', 'Wildcard matching'], 1, 'EASY'),
  q('What is the purpose of _bulk API?', ['Bulk delete only', 'Perform multiple index/delete/update operations in a single API call for efficiency', 'Bulk export', 'Cluster management'], 1, 'EASY'),
  q('What is an Elasticsearch cluster?', ['A single node', 'One or more nodes that together hold all data and provide federated indexing and search', 'A data center', 'A type of index'], 1, 'EASY'),
  q('What does the _cat/indices API do?', ['Searches an index', 'Returns a compact, human-readable listing of all indices with their health, status, and size', 'Creates an index', 'Deletes an index'], 1, 'EASY'),
  q('What is the green/yellow/red cluster health status?', ['Server load', 'Green=all shards assigned; Yellow=replicas unassigned; Red=some primary shards unassigned', 'CPU usage levels', 'Query performance'], 1, 'EASY'),

  // ── MEDIUM ────────────────────────────────────────────────
  q('What is an inverted index in Elasticsearch?', ['A reverse sort', 'A data structure mapping terms to the documents that contain them — enables fast full-text search', 'A descending index', 'A secondary index'], 1, 'MEDIUM'),
  q('What is the difference between match and term queries?', ['No difference', 'match analyzes the query string (tokenizes); term searches for exact term without analysis', 'term analyzes input', 'match is for numbers only'], 1, 'MEDIUM'),
  q('What is an aggregation in Elasticsearch?', ['A group join', 'A framework for computing analytics over your data — metrics (avg, sum), buckets (terms, range), pipelines', 'A type of query', 'A shard operation'], 1, 'MEDIUM'),
  q('What is the difference between filter and query context?', ['No difference', 'Query context scores documents by relevance; filter context just includes/excludes without scoring — filters are cached', 'Filter scores documents', 'Query context is cached'], 1, 'MEDIUM'),
  q('What is dynamic mapping?', ['Manual mapping only', 'ES automatically detects and maps field types when new fields are encountered in documents', 'A query feature', 'A shard feature'], 1, 'MEDIUM'),
  q('What is the purpose of a custom analyzer?', ['Speeding up queries', 'Customize text analysis pipeline: character filters + tokenizer + token filters for specific language/domain needs', 'A caching mechanism', 'A mapping type'], 1, 'MEDIUM'),
  q('What is the difference between index and store settings for a field?', ['Same thing', 'index=field is searchable; store=field value stored separately (ES stores source by default)', 'store makes field searchable', 'index stores the value'], 1, 'MEDIUM'),
  q('What is a bool query in Elasticsearch?', ['A yes/no query', 'Combines multiple queries with must (AND scored), filter (AND cached), should (OR), must_not (NOT) clauses', 'A binary search', 'A term query variant'], 1, 'MEDIUM'),
  q('What is the significance of _source in Elasticsearch?', ['A routing key', 'The original JSON document stored with the indexed document — returned in search results', 'A score field', 'A shard identifier'], 1, 'MEDIUM'),
  q('What is the refresh interval in Elasticsearch?', ['Backup frequency', 'How often ES refreshes the index making new documents searchable (default 1s) — lower values = higher write overhead', 'Cache clear time', 'Snapshot interval'], 1, 'MEDIUM'),
  q('What is a nested query in Elasticsearch?', ['A sub-query', 'Used to query nested field type — treats array of objects as independent indexed documents', 'A join query', 'A parent-child query'], 1, 'MEDIUM'),
  q('What is the difference between nested and parent-child relationships?', ['Same thing', 'Nested: objects stored in same document (faster reads); parent-child: separate documents with join field (more flexible but slower)', 'Parent-child is deprecated', 'Nested is for separate docs'], 1, 'MEDIUM'),
  q('What are index templates?', ['Backup templates', 'Automatically apply mappings, settings, and aliases to indices matching a pattern when created', 'Query templates', 'Dashboard templates'], 1, 'MEDIUM'),
  q('What is the significance of routing in Elasticsearch?', ['URL routing', 'Controls which shard a document is stored on — custom routing co-locates related documents for faster queries', 'Load balancing', 'Request routing'], 1, 'MEDIUM'),
  q('What is a scroll query?', ['Pagination only', 'Retrieves large result sets efficiently by maintaining a snapshot of the index state across multiple requests', 'A cached query', 'A filter type'], 1, 'MEDIUM'),
  q('What is the difference between scroll and search_after?', ['No difference', 'Scroll uses a point-in-time snapshot (memory intensive); search_after is stateless pagination using last result values', 'search_after is deprecated', 'Scroll is real-time'], 1, 'MEDIUM'),
  q('What is an alias in Elasticsearch?', ['An index rename', 'A secondary name for one or more indices — allows zero-downtime reindexing and filtered views', 'A type of mapping', 'A query shortcut'], 1, 'MEDIUM'),
  q('What is the _reindex API?', ['Backup API', 'Copies documents from one index to another — useful for changing mappings, settings, or index structure', 'A bulk delete', 'A shard migration'], 1, 'MEDIUM'),
  q('What is the fielddata setting in Elasticsearch?', ['A storage option', 'Enables loading text fields into memory for aggregations and sorting on analyzed fields (memory intensive)', 'A cache type', 'A mapping type'], 1, 'MEDIUM'),
  q('What is a snapshot in Elasticsearch?', ['A query result', 'A backup of indices or the whole cluster saved to a repository (filesystem, S3, etc.)', 'A filtered view', 'A point-in-time query'], 1, 'MEDIUM'),

  // ── HARD ──────────────────────────────────────────────────
  q('How does Elasticsearch handle near real-time (NRT) search?', ['Immediate search', 'Documents are written to an in-memory buffer, then periodically refreshed (default 1s) to a new segment making them searchable', 'All writes are immediate', 'Using a write cache'], 1, 'HARD'),
  q('What is the Lucene segment and merge process?', ['An index type', 'Documents are written to new immutable segments; background merges combine smaller segments to reduce overhead and improve performance', 'A query optimization', 'A shard operation'], 1, 'HARD'),
  q('What is the difference between doc_values and fielddata?', ['Same thing', 'doc_values: columnar on-disk data structure for sorting/aggregations on keyword/numeric fields (default); fielddata: in-memory for text fields (expensive)', 'fielddata is on disk', 'doc_values only for text'], 1, 'HARD'),
  q('What is cross-cluster search in Elasticsearch?', ['Searching within one cluster', 'The ability to run queries across multiple ES clusters from a single request — federated search', 'A replication feature', 'A snapshot feature'], 1, 'HARD'),
  q('What is the significance of the translog in Elasticsearch?', ['A query log', 'A write-ahead log ensuring durability — operations are written to translog before being flushed to Lucene segments, enabling crash recovery', 'A monitoring log', 'An audit trail'], 1, 'HARD'),
  q('What is shard allocation awareness?', ['Shard counting', 'Configures ES to allocate primary and replica shards across different zones/racks to ensure availability during partial failures', 'A query routing feature', 'A performance setting'], 1, 'HARD'),
  q('What is the percolator feature?', ['A coffee reference', 'Reverse search — store queries as documents, then check which queries match a given document (used for alerting)', 'A filter cache', 'A suggest feature'], 1, 'HARD'),
  q('What is a circuit breaker in Elasticsearch?', ['An error type', 'Prevents out-of-memory errors by estimating memory needed for operations and rejecting requests that would exceed limits', 'A timeout mechanism', 'A shard failure handler'], 1, 'HARD'),
  q('How does Elasticsearch handle split-brain and what prevents it?', ['A node failure', 'Split-brain = two cluster parts both think they are master; prevented by discovery.minimum_master_nodes (now deprecated) — Zen2 uses quorum-based voting', 'A network partition only', 'By using replicas'], 1, 'HARD'),
  q('What is the difference between update_by_query and reindex?', ['No difference', 'update_by_query modifies existing documents in-place within the same index; reindex copies to a different index allowing structural changes', 'reindex is in-place', 'update_by_query copies docs'], 1, 'HARD'),
];

// ─────────────────────────────────────────────────────────────
// CATEGORY: TypeScript  (20E + 20M + 10H = 50)
// ─────────────────────────────────────────────────────────────
export const typescriptQuestions = [
  // ── EASY ──────────────────────────────────────────────────
  q('What is TypeScript?', ['A new programming language', 'A statically typed superset of JavaScript that compiles to plain JavaScript', 'A JavaScript framework', 'A runtime environment'], 1, 'EASY'),
  q('What is a type annotation in TypeScript?', ['A code comment', 'Explicitly specifying the type of a variable, parameter, or return value using : Type syntax', 'A decorator', 'A generic'], 1, 'EASY'),
  q('What is the "any" type in TypeScript?', ['A generic type', 'Opts out of type checking — variable can hold any value', 'A union type', 'A null type'], 1, 'EASY'),
  q('What is the difference between "interface" and "type" in TypeScript?', ['No difference', 'interface is for object shapes (extendable with declaration merging); type is more flexible (unions, primitives, intersections)', 'type is deprecated', 'interface supports unions'], 1, 'EASY'),
  q('What is a union type in TypeScript?', ['A merged interface', 'A type that can be one of several types: string | number | boolean', 'A type intersection', 'A generic constraint'], 1, 'EASY'),
  q('What does the "readonly" modifier do?', ['Makes property optional', 'Prevents a property from being reassigned after initialization', 'Makes property public', 'Removes property from type'], 1, 'EASY'),
  q('What is the purpose of the "?" in TypeScript?', ['Null check', 'Marks a property or parameter as optional', 'Ternary operator only', 'A generic constraint'], 1, 'EASY'),
  q('What is a tuple in TypeScript?', ['A type of array', 'An array with a fixed number of elements where each position has a known type', 'A named array', 'A generic array'], 1, 'EASY'),
  q('What is an enum in TypeScript?', ['A type alias', 'A way to define named numeric or string constants', 'An interface type', 'A generic constraint'], 1, 'EASY'),
  q('What does "never" type represent in TypeScript?', ['A null type', 'A type for values that never occur — functions that always throw or run forever', 'An empty type', 'A void type'], 1, 'EASY'),
  q('What is the "void" type used for?', ['Null returns', 'Indicates a function does not return a meaningful value', 'An empty object', 'A promise type'], 1, 'EASY'),
  q('What is type inference in TypeScript?', ['Manual type assignment', 'TypeScript automatically determines the type of a variable based on its initial value', 'A runtime feature', 'A build tool feature'], 1, 'EASY'),
  q('What is the "unknown" type?', ['Same as any', 'A type-safe alternative to any — must be narrowed before use', 'An undefined alias', 'A generic type'], 1, 'EASY'),
  q('How do you define a function type in TypeScript?', ['func: () = void', '(param: type) => returnType', 'function: type', 'fn = new Function()'], 1, 'EASY'),
  q('What is an intersection type?', ['A union variant', 'Combines multiple types into one: TypeA & TypeB — object must satisfy all combined types', 'A type alias', 'A generic bound'], 1, 'EASY'),
  q('What does the "as" keyword do in TypeScript?', ['Type conversion', 'Type assertion — tells TypeScript to treat a value as a specific type', 'Variable assignment', 'Import alias'], 1, 'EASY'),
  q('What are access modifiers in TypeScript classes?', ['Naming conventions', 'public (default), private (class only), protected (class + subclasses) control visibility of class members', 'Type annotations', 'Generic constraints'], 1, 'EASY'),
  q('What is tsconfig.json?', ['A test config', 'The TypeScript compiler configuration file specifying compiler options and project settings', 'A runtime config', 'A package config'], 1, 'EASY'),
  q('What does "strict" mode in tsconfig do?', ['Enables linting', 'Enables all strict type-checking options including strictNullChecks, noImplicitAny, etc.', 'Prevents compilation', 'Enables warnings only'], 1, 'EASY'),
  q('What is the difference between null and undefined in TypeScript strict mode?', ['Both same', 'null is explicit absence of value; undefined is uninitialized — both are separate types in strict mode', 'null is not a type', 'undefined is null'], 1, 'EASY'),

  // ── MEDIUM ────────────────────────────────────────────────
  q('What are generics in TypeScript?', ['A type alias', 'Type parameters that allow functions and classes to work with different types while maintaining type safety', 'A runtime feature', 'A code generator'], 1, 'MEDIUM'),
  q('What is a generic constraint?', ['A type limit', 'Using "extends" to restrict what types can be used as a generic parameter: T extends SomeType', 'A type intersection', 'A decorator'], 1, 'MEDIUM'),
  q('What is type narrowing?', ['Reducing types', 'The process of refining a broader type to a more specific one using type guards (typeof, instanceof, in, discriminated unions)', 'A generic operation', 'A compiler warning'], 1, 'MEDIUM'),
  q('What is a discriminated union?', ['A type error', 'A union of types that share a common literal property (discriminant) used to narrow types in switch/if statements', 'A generic type', 'An enum alias'], 1, 'MEDIUM'),
  q('What are mapped types in TypeScript?', ['A Map data structure', 'Transform existing types by iterating over their keys: { [K in keyof T]: NewType }', 'A type alias', 'A utility type only'], 1, 'MEDIUM'),
  q('What are conditional types?', ['Ternary for values', 'Types that resolve to different types based on a condition: T extends U ? X : Y', 'A type guard', 'A generic constraint'], 1, 'MEDIUM'),
  q('What is the Partial utility type?', ['Removes all properties', 'Makes all properties of a type optional: Partial<T>', 'Makes all properties required', 'Picks some properties'], 1, 'MEDIUM'),
  q('What is the Required utility type?', ['Same as Partial', 'Makes all properties of a type required (removes optional ?): Required<T>', 'Makes properties optional', 'Removes readonly'], 1, 'MEDIUM'),
  q('What is the Pick utility type?', ['Removes properties', 'Creates a type by selecting specific properties: Pick<T, "key1" | "key2">', 'Merges types', 'Maps all properties'], 1, 'MEDIUM'),
  q('What is the Omit utility type?', ['Removes all properties', 'Creates a type by excluding specific properties: Omit<T, "key1" | "key2">', 'Same as Pick', 'Adds properties'], 1, 'MEDIUM'),
  q('What is the Record utility type?', ['A data record', 'Creates a type with specified keys and value types: Record<Keys, ValueType>', 'A tuple type', 'A mapped type alias'], 1, 'MEDIUM'),
  q('What is a decorator in TypeScript?', ['A design pattern', 'A special declaration that can be attached to class/method/property to add metadata or modify behavior', 'A type annotation', 'A generic'], 1, 'MEDIUM'),
  q('What is declaration merging?', ['Combining files', 'TypeScript merges multiple declarations of the same name (interface, namespace) into a single definition', 'A type alias feature', 'A module feature'], 1, 'MEDIUM'),
  q('What is the infer keyword in TypeScript?', ['Runtime inference', 'Used inside conditional types to extract and use a type from another type: T extends Promise<infer R> ? R : never', 'A generic constraint', 'A type guard'], 1, 'MEDIUM'),
  q('What is a type guard?', ['A null check only', 'A runtime check that narrows type within a scope: typeof, instanceof, or custom user-defined type guard functions', 'A compiler feature only', 'A decorator'], 1, 'MEDIUM'),
  q('What is the difference between interface extension and type intersection?', ['No difference', 'Interface uses extends creating a new interface; type uses & (intersection) — both merge properties but interface supports declaration merging', 'type supports merging', 'intersection creates new interface'], 1, 'MEDIUM'),
  q('What is module augmentation in TypeScript?', ['Modifying node_modules', 'Extending an existing module\'s types by declaring additional members in a separate declaration file', 'A build tool feature', 'A decorator feature'], 1, 'MEDIUM'),
  q('What is the ReturnType utility type?', ['A function type', 'Extracts the return type of a function type: ReturnType<typeof fn>', 'A parameter type', 'A generic type'], 1, 'MEDIUM'),
  q('What are template literal types?', ['Template strings only', 'Types formed from template literal syntax: type Greeting = `Hello ${string}` — powerful for string manipulation at type level', 'A runtime feature', 'A string type alias'], 1, 'MEDIUM'),
  q('What is the difference between type-only imports and regular imports?', ['No difference', 'import type ensures the import is erased at runtime — no value code is emitted, reducing bundle size', 'type imports are slower', 'Regular imports erase at runtime'], 1, 'MEDIUM'),

  // ── HARD ──────────────────────────────────────────────────
  q('What is the difference between structural and nominal typing?', ['Same concept', 'TypeScript uses structural typing — types are compatible if they have the same shape, regardless of name. Nominal typing checks names explicitly.', 'TypeScript uses nominal', 'Both are supported'], 1, 'HARD'),
  q('What is variance in TypeScript generics?', ['A statistical concept', 'How subtype relationships of composite types relate to their components: covariant (preserves order), contravariant (reverses order), invariant (must be exact)', 'A generic constraint', 'A mapped type feature'], 1, 'HARD'),
  q('What are higher-kinded types and why TypeScript cannot fully express them?', ['Advanced generics', 'Types parameterized by type constructors (like Functor<F>). TypeScript lacks direct HKT support — simulated with workarounds like type-level maps', 'A utility type', 'A conditional type'], 1, 'HARD'),
  q('What is the purpose of satisfies operator (TypeScript 4.9)?', ['Type assertion', 'Validates that an expression matches a type without widening the inferred type — combines type safety with inference', 'Same as as', 'A runtime check'], 1, 'HARD'),
  q('What is a homomorphic mapped type?', ['A simple mapped type', 'A mapped type that maps over keys of T preserving modifiers: { [K in keyof T]: ... } — preserves optional and readonly', 'Any mapped type', 'A conditional type'], 1, 'HARD'),
  q('What is the NoInfer utility type (TypeScript 5.4)?', ['Prevents any type', 'Prevents TypeScript from using the wrapped type as an inference site — forces caller to provide explicit type', 'A generic constraint', 'A conditional type'], 1, 'HARD'),
  q('How does TypeScript handle excess property checking?', ['Ignores extra props', 'Object literals trigger excess property checking — extra properties are errors. Assigning via variable bypasses this check.', 'Always allows extra props', 'Only with strict mode'], 1, 'HARD'),
  q('What is the difference between abstract class and interface at runtime?', ['No difference', 'Abstract classes compile to real JavaScript classes with prototype; interfaces are erased completely at runtime — zero JS output', 'Interfaces compile to objects', 'Abstract classes are erased'], 1, 'HARD'),
  q('What is type-level programming in TypeScript?', ['Runtime programming', 'Using TypeScript\'s type system as a computation platform — recursive conditional types, template literals, infer, and mapped types to compute new types', 'A metaprogramming tool', 'A decorator pattern'], 1, 'HARD'),
  q('What is the const assertion (as const) and how does it affect types?', ['Makes variable constant', 'Narrows the type to its most specific literal type, marks arrays as readonly tuples, and prevents widening: const x = [1, 2] as const → readonly [1, 2]', 'Same as Object.freeze', 'A runtime assertion'], 1, 'HARD'),
];

// ─────────────────────────────────────────────────────────────
// All new questions grouped by category name
// ─────────────────────────────────────────────────────────────
export const newQuestionsByCategory = {
  'Java Programming':     javaQuestions,
  'Docker & Kubernetes':  dockerQuestions,
  'Elasticsearch':        elasticsearchQuestions,
  'TypeScript':           typescriptQuestions,
};
