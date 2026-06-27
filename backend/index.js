const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const config = require('./config');

const app = express();
app.use(express.json());
app.use(cors());

const PORT = process.env.PORT || 3000;

function normalizeEntry(raw) {
  if (typeof raw !== 'string') {
    return null;
  }
  return raw.trim();
}

function isValidEdge(entry) {
  return /^([A-Z])->([A-Z])$/.test(entry);
}

function parseEdge(entry) {
  const match = /^([A-Z])->([A-Z])$/.exec(entry);
  return match ? { parent: match[1], child: match[2] } : null;
}

function detectCycle(nodes, adjacency) {
  const visited = new Set();
  const stack = new Set();

  function dfs(node) {
    if (stack.has(node)) {
      return true;
    }
    if (visited.has(node)) {
      return false;
    }
    visited.add(node);
    stack.add(node);
    const children = adjacency.get(node) || [];
    for (const child of children) {
      if (dfs(child)) {
        return true;
      }
    }
    stack.delete(node);
    return false;
  }

  for (const node of nodes) {
    if (!visited.has(node) && dfs(node)) {
      return true;
    }
  }
  return false;
}

function buildNestedTree(root, adjacency) {
  const children = adjacency.get(root) || [];
  const node = {};
  for (const child of children.sort()) {
    node[child] = buildNestedTree(child, adjacency);
  }
  return node;
}

function computeDepth(root, adjacency) {
  const children = adjacency.get(root) || [];
  if (children.length === 0) {
    return 1;
  }
  let maxDepth = 0;
  for (const child of children) {
    maxDepth = Math.max(maxDepth, computeDepth(child, adjacency));
  }
  return 1 + maxDepth;
}

function createGraph(data) {
  const invalid_entries = [];
  const duplicate_edges = [];
  const seenEdges = new Set();
  const duplicateSet = new Set();
  const childParent = new Map();
  const effectiveEdges = [];
  const nodes = new Set();

  for (const rawEntry of Array.isArray(data) ? data : []) {
    const trimmed = normalizeEntry(rawEntry);
    if (!trimmed) {
      invalid_entries.push(typeof rawEntry === 'string' ? trimmed || rawEntry : String(rawEntry));
      continue;
    }

    if (!isValidEdge(trimmed)) {
      invalid_entries.push(trimmed);
      continue;
    }

    const { parent, child } = parseEdge(trimmed);
    if (parent === child) {
      invalid_entries.push(trimmed);
      continue;
    }

    const edgeKey = `${parent}->${child}`;
    if (seenEdges.has(edgeKey)) {
      if (!duplicateSet.has(edgeKey)) {
        duplicate_edges.push(edgeKey);
        duplicateSet.add(edgeKey);
      }
      continue;
    }

    seenEdges.add(edgeKey);
    if (childParent.has(child)) {
      continue;
    }

    childParent.set(child, parent);
    effectiveEdges.push({ parent, child });
    nodes.add(parent);
    nodes.add(child);
  }

  const adjacency = new Map();
  for (const { parent, child } of effectiveEdges) {
    if (!adjacency.has(parent)) {
      adjacency.set(parent, []);
    }
    adjacency.get(parent).push(child);
  }

  const undirected = new Map();
  for (const node of nodes) {
    undirected.set(node, new Set());
  }
  for (const { parent, child } of effectiveEdges) {
    undirected.get(parent).add(child);
    undirected.get(child).add(parent);
  }

  const components = [];
  const visited = new Set();
  for (const node of nodes) {
    if (visited.has(node)) {
      continue;
    }
    const stack = [node];
    const component = new Set();
    visited.add(node);
    while (stack.length > 0) {
      const current = stack.pop();
      component.add(current);
      for (const neighbor of undirected.get(current) || []) {
        if (!visited.has(neighbor)) {
          visited.add(neighbor);
          stack.push(neighbor);
        }
      }
    }
    components.push(component);
  }

  const hierarchies = [];
  for (const component of components) {
    const componentEdges = effectiveEdges.filter(({ parent, child }) => component.has(parent) && component.has(child));
    const componentNodes = Array.from(component);
    const componentAdjacency = new Map();
    for (const node of componentNodes) {
      componentAdjacency.set(node, []);
    }
    for (const { parent, child } of componentEdges) {
      componentAdjacency.get(parent).push(child);
    }

    const has_cycle = detectCycle(componentNodes, componentAdjacency);
    const childSet = new Set(componentEdges.map(({ child }) => child));
    const roots = componentNodes.filter((node) => !childSet.has(node)).sort();
    const root = roots.length > 0 ? roots[0] : componentNodes.sort()[0];

    if (has_cycle) {
      hierarchies.push({
        root,
        tree: {},
        has_cycle: true
      });
      continue;
    }

    const tree = { [root]: buildNestedTree(root, componentAdjacency) };
    const depth = computeDepth(root, componentAdjacency);
    hierarchies.push({
      root,
      tree,
      depth
    });
  }

  hierarchies.sort((a, b) => a.root.localeCompare(b.root));

  const total_trees = hierarchies.filter((item) => !item.has_cycle).length;
  const total_cycles = hierarchies.filter((item) => item.has_cycle).length;
  const trees = hierarchies.filter((item) => !item.has_cycle);
  const largest_tree_root = trees.length === 0
    ? ''
    : trees.reduce((winner, item) => {
      if (!winner || item.depth > winner.depth) {
        return item;
      }
      if (item.depth === winner.depth && item.root < winner.root) {
        return item;
      }
      return winner;
    }, null).root;

  return {
    hierarchies,
    invalid_entries,
    duplicate_edges,
    summary: {
      total_trees,
      total_cycles,
      largest_tree_root
    }
  };
}

app.post('/bfhl', (req, res) => {
  const { data } = req.body || {};
  const result = createGraph(data);
  res.json({
    user_id: config.user_id,
    email_id: config.email_id,
    college_roll_number: config.college_roll_number,
    hierarchies: result.hierarchies,
    invalid_entries: result.invalid_entries,
    duplicate_edges: result.duplicate_edges,
    summary: result.summary
  });
});

const frontendDir = path.join(__dirname, '..', 'frontend');
if (fs.existsSync(frontendDir)) {
  app.use(express.static(frontendDir));
  app.get('*', (req, res) => {
    res.sendFile(path.join(frontendDir, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`BFHL API running on http://localhost:${PORT}`);
});
