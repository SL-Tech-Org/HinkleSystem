// Audit public routes without credentials or a backend. Authenticated journeys
// still need a manual accessibility review against the running application.
const site = process.env.LIGHTHOUSE_SITE;
const projects = {
  customer: {
    dist: 'custFrontend',
    routes: ['/register', '/login'],
  },
  staff: {
    dist: 'empFrontend',
    routes: ['/login'],
  },
};

if (!projects[site]) {
  throw new Error('LIGHTHOUSE_SITE must be customer or staff');
}

module.exports = {
  ci: {
    collect: {
      staticDistDir: `./frontend/dist/${projects[site].dist}/browser`,
      isSinglePageApplication: true,
      url: projects[site].routes.map((route) => `http://localhost${route}`),
      numberOfRuns: 1,
      settings: {
        onlyCategories: ['accessibility'],
        chromeFlags: '--no-sandbox',
      },
    },
    assert: {
      assertions: {
        'categories:accessibility': ['error', { minScore: 0.9 }],
      },
    },
  },
};
