// Catálogo de tecnologías. Lo comparten la Action (Node) y el navegador.
//
//   id        identificador estable (se usa en la URL y en config.js)
//   cat       lang | web | mobile | data | infra | ai | lib | tool | concept
//   fam       familia: dos tecnologías de la misma familia son «relacionadas»
//   alias     cómo aparece escrita en una oferta (expresiones regulares, sin distinguir mayúsculas)
//   exact     como alias, pero distinguiendo mayúsculas (nombres que también son palabras)
//   pkg       paquetes de pip / npm / cargo que la delatan
//   img       imágenes Docker o paquetes de apt que la delatan
//   file      rutas que la delatan
//   inc       cabeceras de C/C++ que la delatan
//   implies   tecnologías que se dan por usadas con esta

// Nombres de una letra o palabra corriente: solo cuentan dentro de una lista o tras un conector.
const listed = (name) => {
  const before = '(?:^|[,;:/(|•·*\\-–]|(?<![\\wáéíóúñ])(?:[Ee]n|[Ii]n|of|de|y|e|and|o|or|[Ww]ith|[Cc]on|[Ll]enguaje|[Ll]anguage|[Uu]sing|[Uu]sando))';
  const after = '(?=\\s*(?:$|[,;/)|]|(?:y|e|and|o|or|language|programming|developer|code)(?![\\wáéíóúñ])))';
  const connector = '(?:[,/]|(?<![\\wáéíóúñ])(?:en|in|y|e|and|o|or|with|con))';
  return [`${before}[ \\t]*${name}${after}`, `${connector}[ \\t]*${name}\\.(?=\\s*$|\\s+[A-ZÁÉÍÓÚ][a-záéíóú]+\\s+[a-záéíóú])`];
};

const T = (id, name, cat, o = {}) => ({ id, name, cat, ...o });

export const catalog = [
  // Lenguajes
  T('c', 'C', 'lang', { fam: 'c-family', raw: [...listed('C'), '(?<![\\w.])ANSI C(?![\\w+#])', '(?<![\\w.])C(?=/C\\+\\+)'], ext: ['c', 'h'] }),
  T('cpp', 'C++', 'lang', { fam: 'c-family', alias: ['c\\+\\+(?:\\d\\d)?', 'cpp'], ext: ['cpp', 'hpp', 'cc', 'cxx', 'hh', 'tpp', 'ipp'] }),
  T('csharp', 'C#', 'lang', { alias: ['c#', 'c sharp', '\\.net(?: core)?', 'asp\\.net'], ext: ['cs'] }),
  T('python', 'Python', 'lang', { alias: ['python\\s?\\d?(?:\\.\\d+)?'], ext: ['py'] }),
  T('javascript', 'JavaScript', 'lang', { fam: 'js', alias: ['javascript', 'ecmascript', 'es6'], exact: ['JS'], ext: ['js', 'mjs', 'cjs', 'jsx'] }),
  T('typescript', 'TypeScript', 'lang', { fam: 'js', alias: ['typescript'], exact: ['TS'], ext: ['ts', 'tsx'] }),
  T('java', 'Java', 'lang', { fam: 'jvm', alias: ['java\\s?\\d*'], ext: ['java'] }),
  T('kotlin', 'Kotlin', 'lang', { fam: 'jvm', alias: ['kotlin'], ext: ['kt', 'kts'] }),
  T('go', 'Go', 'lang', { alias: ['golang'], raw: listed('Go'), ext: ['go'] }),
  T('rust', 'Rust', 'lang', { exact: ['Rust'], ext: ['rs'], file: ['(^|/)Cargo\\.toml$'] }),
  T('r', 'R', 'lang', { raw: listed('R'), ext: ['r', 'R'] }),
  T('php', 'PHP', 'lang', { alias: ['php\\s?\\d*'], ext: ['php'], img: ['php', 'php-fpm', 'php\\d[\\d.]*-\\w+'] }),
  T('ruby', 'Ruby', 'lang', { alias: ['ruby', 'ruby on rails'], ext: ['rb'] }),
  T('swift', 'Swift', 'lang', { exact: ['Swift', 'SwiftUI'], ext: ['swift'] }),
  T('dart', 'Dart', 'lang', { exact: ['Dart'], ext: ['dart'] }),
  T('scala', 'Scala', 'lang', { fam: 'jvm', exact: ['Scala'], ext: ['scala'] }),
  T('lua', 'Lua', 'lang', { exact: ['Lua'], ext: ['lua'] }),
  T('assembly', 'Assembly', 'lang', { alias: ['assembly language', 'assembler', 'ensamblador', 'x86', 'nasm'], ext: ['s', 'asm', 'S'] }),
  T('shell', 'Shell / Bash', 'lang', { alias: ['bash', 'shell(?: |-)?script(?:ing|s)?', 'zsh'], exact: ['Shell'], ext: ['sh', 'bash', 'zsh'] }),
  T('html', 'HTML', 'lang', { alias: ['html\\s?5?'], ext: ['html', 'htm'] }),
  T('css', 'CSS', 'lang', { alias: ['css\\s?3?', 'sass', 'scss'], ext: ['css', 'scss', 'sass'] }),
  T('sql', 'SQL', 'lang', { alias: ['sql', 'bases? de datos relacional(?:es)?', 'relational databases?'], ext: ['sql'] }),

  // Web y backend
  T('fastapi', 'FastAPI', 'web', { fam: 'py-web', alias: ['fast\\s?api'], pkg: ['fastapi'], implies: ['rest'] }),
  T('django', 'Django', 'web', { fam: 'py-web', alias: ['django'], pkg: ['django', 'djangorestframework'] }),
  T('flask', 'Flask', 'web', { fam: 'py-web', alias: ['flask'], pkg: ['flask'] }),
  T('node', 'Node.js', 'web', { fam: 'node-web', alias: ['node\\.?\\s?js'], exact: ['Node'], img: ['node', 'nodejs'] }),
  T('express', 'Express', 'web', { fam: 'node-web', alias: ['express\\.?js'], exact: ['Express'], pkg: ['express'], implies: ['node'] }),
  T('fastify', 'Fastify', 'web', { fam: 'node-web', alias: ['fastify'], pkg: ['fastify'], implies: ['node'] }),
  T('nestjs', 'NestJS', 'web', { fam: 'node-web', alias: ['nest\\.?js'], pkg: ['@nestjs/core'], implies: ['node'] }),
  T('spring', 'Spring', 'web', { alias: ['spring\\s?boot'], exact: ['Spring'] }),
  T('laravel', 'Laravel', 'web', { alias: ['laravel'] }),
  T('wordpress', 'WordPress', 'web', { alias: ['wordpress'], img: ['wordpress'], text: ['wp-cli', 'wp core', 'wordpress\\.org'], implies: ['php'] }),
  T('react', 'React', 'web', { fam: 'frontend', alias: ['react(?:\\.?js)?(?!\\s?native)'], pkg: ['react'] }),
  T('vue', 'Vue', 'web', { fam: 'frontend', alias: ['vue(?:\\.?js)?'], pkg: ['vue'] }),
  T('angular', 'Angular', 'web', { fam: 'frontend', alias: ['angular(?:\\.?js)?'], pkg: ['@angular/core'] }),
  T('svelte', 'Svelte', 'web', { fam: 'frontend', alias: ['svelte'], pkg: ['svelte'] }),
  T('nextjs', 'Next.js', 'web', { fam: 'frontend', alias: ['next\\.?js'], pkg: ['next'], implies: ['react'] }),
  T('tailwind', 'Tailwind CSS', 'web', { alias: ['tailwind(?:\\s?css)?'], pkg: ['tailwindcss'], implies: ['css'] }),
  T('rest', 'API REST', 'web', { alias: ['rest\\s?ful', 'apis? rest', 'rest apis?'], exact: ['REST'] }),
  T('graphql', 'GraphQL', 'web', { alias: ['graphql'], pkg: ['graphql'] }),

  // Móvil
  T('react-native', 'React Native', 'mobile', { fam: 'mobile', alias: ['react\\s?native'], pkg: ['react-native'], implies: ['react'] }),
  T('expo', 'Expo', 'mobile', { fam: 'mobile', exact: ['Expo'], pkg: ['expo'], implies: ['react-native'] }),
  T('flutter', 'Flutter', 'mobile', { fam: 'mobile', alias: ['flutter'] }),
  T('android', 'Android', 'mobile', { fam: 'mobile', alias: ['android'] }),
  T('ios', 'iOS', 'mobile', { fam: 'mobile', exact: ['iOS'] }),

  // Datos
  T('mariadb', 'MariaDB', 'data', { fam: 'sql-db', alias: ['maria\\s?db'], img: ['mariadb', 'mariadb-server'], pkg: ['mariadb'], implies: ['sql'] }),
  T('mysql', 'MySQL', 'data', { fam: 'sql-db', alias: ['my\\s?sql'], img: ['mysql', 'mysql-server'], pkg: ['mysql', 'mysql2', 'pymysql', 'mysqlclient', 'mysql-connector-python'], implies: ['sql'] }),
  T('postgresql', 'PostgreSQL', 'data', { fam: 'sql-db', alias: ['postgre(?:s|sql)(?:ql)?', 'postgres'], img: ['postgres', 'postgresql'], pkg: ['psycopg', 'psycopg2', 'psycopg2-binary', 'asyncpg', 'pg'], implies: ['sql'] }),
  T('sqlite', 'SQLite', 'data', { fam: 'sql-db', alias: ['sqlite\\s?3?'], img: ['sqlite3'], pkg: ['sqlite3', 'better-sqlite3', 'aiosqlite'], text: ['sqlite:///'], implies: ['sql'] }),
  T('sqlserver', 'SQL Server', 'data', { fam: 'sql-db', alias: ['(?:ms|microsoft)?\\s?sql\\s?server', 't-sql'] }),
  T('oracle', 'Oracle DB', 'data', { fam: 'sql-db', alias: ['oracle(?: db| database)?', 'pl/sql'] }),
  T('mongodb', 'MongoDB', 'data', { fam: 'nosql', alias: ['mongo\\s?(?:db)?'], img: ['mongo'], pkg: ['pymongo', 'mongodb', 'mongoose'] }),
  T('redis', 'Redis', 'data', { fam: 'nosql', alias: ['redis'], img: ['redis', 'redis-server'], pkg: ['redis', 'ioredis'] }),
  T('elasticsearch', 'Elasticsearch', 'data', { fam: 'nosql', alias: ['elastic\\s?search'], img: ['elasticsearch'] }),
  T('sqlalchemy', 'SQLAlchemy', 'data', { fam: 'orm', alias: ['sql\\s?alchemy', 'sqlmodel'], pkg: ['sqlalchemy', 'sqlmodel'], implies: ['sql'] }),
  T('prisma', 'Prisma', 'data', { fam: 'orm', exact: ['Prisma'], pkg: ['prisma', '@prisma/client'] }),
  T('alembic', 'Alembic', 'data', { alias: ['alembic'], pkg: ['alembic'] }),
  T('pandas', 'pandas', 'data', { fam: 'pydata', alias: ['pandas'], pkg: ['pandas'] }),
  T('numpy', 'NumPy', 'data', { fam: 'pydata', alias: ['numpy'], pkg: ['numpy'] }),
  T('scipy', 'SciPy', 'data', { fam: 'pydata', alias: ['scipy'], pkg: ['scipy'] }),
  T('kafka', 'Kafka', 'data', { fam: 'queue', alias: ['kafka'] }),
  T('rabbitmq', 'RabbitMQ', 'data', { fam: 'queue', alias: ['rabbit\\s?mq'], img: ['rabbitmq'] }),

  // Infraestructura
  T('docker', 'Docker', 'infra', { alias: ['docker', 'dockerfile', 'contenedores', 'containers?', 'contenedor'], file: ['(^|/)Dockerfile(\\.\\w+)?$'] }),
  T('compose', 'Docker Compose', 'infra', { alias: ['docker[ -]?compose'], file: ['(^|/)(docker-)?compose(\\.\\w+)?\\.ya?ml$'], implies: ['docker'] }),
  T('kubernetes', 'Kubernetes', 'infra', { alias: ['kubernetes', 'k8s', 'helm'] }),
  T('nginx', 'NGINX', 'infra', { fam: 'webserver', alias: ['nginx'], img: ['nginx'], file: ['(^|/)nginx\\.conf$'] }),
  T('apache', 'Apache', 'infra', { fam: 'webserver', alias: ['apache(?: http(?:d| server))?(?! (?:kafka|spark|airflow|license))'], img: ['apache2', 'httpd'] }),
  T('linux', 'Linux', 'infra', { alias: ['linux', 'unix', 'debian', 'ubuntu', 'red ?hat'], img: ['debian', 'ubuntu', 'alpine'] }),
  T('ssh', 'SSH', 'infra', { alias: ['ssh', 'openssh'], img: ['openssh-server'], file: ['(^|/)sshd_config$'] }),
  T('tor', 'Tor', 'infra', { exact: ['Tor'], img: ['tor'], file: ['(^|/)torrc$'] }),
  T('tls', 'TLS / OpenSSL', 'infra', { alias: ['openssl', 'tls', 'ssl'], img: ['openssl'] }),
  T('aws', 'AWS', 'infra', { fam: 'cloud', alias: ['aws', 'amazon web services'], pkg: ['boto3'] }),
  T('azure', 'Azure', 'infra', { fam: 'cloud', alias: ['azure'] }),
  T('gcp', 'Google Cloud', 'infra', { fam: 'cloud', alias: ['gcp', 'google cloud(?: platform)?'] }),
  T('terraform', 'Terraform', 'infra', { fam: 'iac', alias: ['terraform'], file: ['\\.tf$'] }),
  T('ansible', 'Ansible', 'infra', { fam: 'iac', alias: ['ansible'] }),
  T('cicd', 'CI/CD', 'infra', { alias: ['ci\\s?/\\s?cd', 'integración continua', 'continuous integration'] }),
  T('github-actions', 'GitHub Actions', 'infra', { fam: 'ci', alias: ['github actions'], file: ['^\\.github/workflows/[^/]+\\.ya?ml$'], implies: ['cicd'] }),
  T('gitlab-ci', 'GitLab CI', 'infra', { fam: 'ci', alias: ['gitlab(?:[ -]ci)?'], file: ['^\\.gitlab-ci\\.yml$'], implies: ['cicd'] }),
  T('jenkins', 'Jenkins', 'infra', { fam: 'ci', alias: ['jenkins'], file: ['(^|/)Jenkinsfile$'], implies: ['cicd'] }),

  // IA
  T('llm', 'LLM', 'ai', { alias: ['llms?', 'large language models?', 'ia generativa', 'generative ai', 'gen\\s?ai', 'modelos de lenguaje'], pkg: ['litellm', 'langchain', 'llama-index'] }),
  T('openai', 'OpenAI API', 'ai', { fam: 'llm-api', alias: ['openai', 'chatgpt', 'gpt-?\\d\\w*'], pkg: ['openai'], implies: ['llm'] }),
  T('anthropic', 'Claude API', 'ai', { fam: 'llm-api', alias: ['anthropic', 'claude'], pkg: ['anthropic', '@anthropic-ai/sdk'], implies: ['llm'] }),
  T('mcp', 'MCP', 'ai', { alias: ['model context protocol'], exact: ['MCP'], pkg: ['mcp', 'fastmcp', '@modelcontextprotocol/sdk'], implies: ['llm'] }),
  T('ml', 'Machine learning', 'ai', { alias: ['machine learning', 'aprendizaje automático', 'deep learning'] }),
  T('pytorch', 'PyTorch', 'ai', { fam: 'ml', alias: ['pytorch'], pkg: ['torch'], implies: ['ml'] }),
  T('tensorflow', 'TensorFlow', 'ai', { fam: 'ml', alias: ['tensorflow'], pkg: ['tensorflow'], implies: ['ml'] }),
  T('sklearn', 'scikit-learn', 'ai', { fam: 'ml', alias: ['scikit[ -]?learn'], pkg: ['scikit-learn', 'sklearn'], implies: ['ml'] }),

  // Librerías
  T('pydantic', 'Pydantic', 'lib', { alias: ['pydantic'], pkg: ['pydantic'] }),
  T('scraping', 'Web scraping', 'lib', { alias: ['(?:web )?scraping', 'beautiful\\s?soup', 'scrapy'], pkg: ['beautifulsoup4', 'bs4', 'scrapy'] }),
  T('pillow', 'Pillow', 'lib', { alias: ['pillow'], pkg: ['pillow', 'PIL'] }),
  T('cryptography', 'Criptografía', 'lib', { en: 'Cryptography', alias: ['criptograf[ií]a', 'cryptography', 'encryption', 'cifrado'], pkg: ['cryptography', 'pycryptodome', 'Crypto', 'hmac', 'nacl'] }),
  T('mlx', 'MLX42', 'lib', { fam: 'graphics', alias: ['mlx\\s?(?:42)?', 'minilibx'], file: ['(^|/)(MLX(42)?|minilibx[\\w-]*)/'], inc: ['MLX42/MLX42.h', 'mlx.h'] }),
  T('opengl', 'OpenGL', 'lib', { fam: 'graphics', alias: ['opengl'], inc: ['GL/gl.h', 'GLFW/glfw3.h'] }),
  T('pdfjs', 'PDF.js', 'lib', { alias: ['pdf\\.js'] }),

  // Herramientas
  T('make', 'Make', 'tool', { fam: 'build', alias: ['makefiles?', 'gnu make'], file: ['(^|/)Makefile$'] }),
  T('cmake', 'CMake', 'tool', { fam: 'build', alias: ['cmake'], file: ['(^|/)CMakeLists\\.txt$'] }),
  T('pytest', 'pytest', 'tool', { alias: ['pytest'], pkg: ['pytest'], file: ['(^|/)conftest\\.py$'] }),
  T('jest', 'Jest', 'tool', { fam: 'testing', exact: ['Jest'], pkg: ['jest'] }),
  T('playwright', 'Playwright', 'tool', { fam: 'testing', alias: ['playwright'], pkg: ['playwright', '@playwright/test'] }),

  // Conceptos (se detectan por las cabeceras de C/C++)
  T('threads', 'Multihilo', 'concept', { en: 'Multithreading', alias: ['multi-?hilo', 'multi-?thread(?:ing|ed)?', 'concurrencia', 'concurrency', 'threads?', 'hilos'], inc: ['pthread.h', 'thread'] }),
  T('sockets', 'Redes / Sockets', 'concept', { en: 'Networking / Sockets', alias: ['sockets?', 'tcp(?:/ip)?', 'networking', 'redes(?! sociales)'], inc: ['sys/socket.h', 'netinet/in.h'] }),
  T('processes', 'Procesos Unix', 'concept', { en: 'Unix processes', alias: ['procesos unix', 'unix processes', 'posix', 'programación de sistemas', 'systems? programming'], inc: ['sys/wait.h'] }),
];

export const byId = new Map(catalog.map((t) => [t.id, t]));

export function techName(id, lang = 'es') {
  const t = byId.get(id);
  return t ? (lang === 'en' && t.en) || t.name : id;
}

const edge = (src, flags) => new RegExp(`(?<![\\wáéíóúñ#.+-])(?:${src})(?![\\wáéíóúñ#]|\\+\\+)`, flags);
const compile = (t) => [
  ...(t.alias || []).map((a) => edge(a, 'iu')),
  ...(t.exact || []).map((a) => edge(a, 'u')),
  ...(t.raw || []).map((a) => new RegExp(a, 'mu')),
];

const compiled = new Map(); // son cientos de expresiones: cada una se prepara la primera vez que se usa

/** Como findTechs, pero hace una pausa tras cada tecnología para poder repartir el trabajo. */
export function* scanTechs(text) {
  const hits = [];
  for (const t of catalog) {
    if (!compiled.has(t.id)) compiled.set(t.id, compile(t));
    let at = Infinity;
    for (const re of compiled.get(t.id)) {
      const m = re.exec(text);
      if (m) at = Math.min(at, m.index);
    }
    if (at < Infinity) hits.push([at, t.id]);
    yield;
  }
  return hits.sort((a, b) => a[0] - b[0]).map((h) => h[1]);
}

/** Hace todas las pausas seguidas. */
export function finish(scan) {
  for (;;) {
    const { done, value } = scan.next();
    if (done) return value;
  }
}

/** Tecnologías mencionadas en un texto libre (una oferta), por orden de aparición. */
export const findTechs = (text) => finish(scanTechs(text));
