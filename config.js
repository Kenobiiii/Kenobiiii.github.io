// Lo único que normalmente hace falta tocar.
export const config = {
  user: 'Kenobiiii',

  // Repos públicos que no se muestran (sin distinguir mayúsculas).
  hidden: ['Kenobiiii', '42_Cursus', 'form'],
  hideForks: true,

  // Repos de otras cuentas en los que has participado: 'cuenta/repo'.
  extraRepos: [],

  // Correcciones por repo. Todo es opcional:
  //   description: { es, en }   texto para los repos sin descripción en GitHub (si falta, se usa el README)
  //   add: ['redis']            tecnologías que la detección no ve
  //   remove: ['shell']         tecnologías que no quieres mostrar
  //   aliases: ['IRC server']   cómo lo llama un CV (expresiones regulares; sustituyen al nombre del
  //                             repo, y [] significa no buscarlo). Hacen falta si se cita con otro
  //                             nombre o si el del repo es una palabra corriente.
  // Los identificadores están en js/core/catalog.js
  overrides: {
    'Kenobiiii.github.io': {
      aliases: [],
      add: ['node', 'pdfjs'],
      description: {
        es: 'Esta web: un grafo de mis proyectos que se actualiza solo desde GitHub y se dibuja sin GPU.',
        en: 'This website: a graph of my projects that updates itself from GitHub and renders without a GPU.',
      },
    },
    Annona: {
      description: {
        es: 'Planificador semanal de comidas, de código abierto y autoalojado, que parte de tu presupuesto, los precios reales del supermercado y lo que tienes en casa.',
        en: 'Open-source, self-hosted weekly meal planner that starts from your budget, real supermarket prices and what you have at home.',
      },
    },
    'Log-Agent': {
      description: {
        es: 'Agente LLM que analiza logs. Proyecto de aprendizaje sobre diseño de herramientas, bucle del agente y evaluaciones.',
        en: 'LLM agent that analyses logs. A learning project about tool design, the agent loop and evals.',
      },
    },
    Arachnida: {
      description: {
        es: 'Dos programas de ciberseguridad: uno recorre una web y descarga sus imágenes, el otro lee sus metadatos.',
        en: 'Two security tools: one crawls a website and downloads its images, the other reads their metadata.',
      },
    },
    ft_onion: {
      description: {
        es: 'Web estática publicada como servicio oculto de Tor, con nginx y acceso por SSH en un contenedor Docker.',
        en: 'Static website published as a Tor hidden service, with nginx and SSH access in a Docker container.',
      },
    },
    ft_irc: {
      aliases: ['ft_irc', 'servidor(?: de)?(?: chat)? IRC', 'IRC(?: chat)? server'],
      description: {
        es: 'Servidor de IRC en C++: varios clientes a la vez, canales y mensajes en tiempo real.',
        en: 'IRC server in C++: multiple simultaneous clients, channels and real-time messaging.',
      },
    },
    inception: {
      aliases: ['(?<!since |from |its |the )inception'],
      description: {
        es: 'Infraestructura de varios contenedores con Docker Compose: NGINX, WordPress y MariaDB, cada uno con su Dockerfile.',
        en: 'Multi-container infrastructure with Docker Compose: NGINX, WordPress and MariaDB, each with its own Dockerfile.',
      },
    },
    Minishell: {
      description: {
        es: 'Shell escrita en C que recrea lo principal de bash: procesos, descriptores de archivo, señales y análisis de comandos.',
        en: 'Shell written in C that recreates the core of bash: processes, file descriptors, signals and command parsing.',
      },
    },
    So_long: {
      aliases: ['so_long'],
      description: { es: 'Juego 2D en C con la librería gráfica MLX42.', en: '2D game in C using the MLX42 graphics library.' },
    },
    Pipex: {
      description: { es: 'Recrea en C el comportamiento de la tubería (|) de la shell.', en: 'Recreates the shell pipe (|) in C.' },
    },
    printf: {
      aliases: ['ft_printf'],
      description: { es: 'Reimplementación en C de la función printf.', en: 'Reimplementation of the printf function in C.' },
    },
    libft: {
      description: { es: 'Librería propia de funciones en C.', en: 'My own library of C functions.' },
    },
    get_next_line: {
      description: { es: 'Función en C que lee un archivo línea a línea.', en: 'C function that reads a file line by line.' },
    },
    Stockholm: { aliases: ['stockholm(?=[^]{0,250}(?:ransomware|cifra|encrypt))'] },
    cpp: { aliases: ['(?:C\\+\\+|CPP) modules?', 'módulos?(?: de)? (?:C\\+\\+|CPP)'] },
    Philosopher: { aliases: ['philosophers?'] },
  },
};
