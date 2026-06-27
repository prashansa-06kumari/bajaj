const submitBtn = document.getElementById('submitBtn');
const exampleBtn = document.getElementById('exampleBtn');
const status = document.getElementById('status');
const resultSection = document.getElementById('result');
const userIdEl = document.getElementById('userId');
const emailIdEl = document.getElementById('emailId');
const rollNumberEl = document.getElementById('rollNumber');
const totalTreesEl = document.getElementById('totalTrees');
const totalCyclesEl = document.getElementById('totalCycles');
const largestRootEl = document.getElementById('largestRoot');
const hierarchiesEl = document.getElementById('hierarchies');
const invalidEntriesEl = document.getElementById('invalidEntries');
const duplicateEdgesEl = document.getElementById('duplicateEdges');
const entriesInput = document.getElementById('entries');

function createTreeView(tree) {
  const rootKeys = Object.keys(tree);
  if (rootKeys.length === 0) {
    return document.createTextNode('{}');
  }

  const ul = document.createElement('ul');
  ul.className = 'tree-list';

  function buildList(node, parentEl) {
    const keys = Object.keys(node).sort();
    for (const key of keys) {
      const li = document.createElement('li');
      li.textContent = key;
      parentEl.appendChild(li);
      const children = node[key];
      if (children && Object.keys(children).length > 0) {
        const childUl = document.createElement('ul');
        childUl.className = 'tree-list';
        li.appendChild(childUl);
        buildList(children, childUl);
      }
    }
  }

  buildList(tree, ul);
  return ul;
}

function setStatus(message, error = false) {
  status.textContent = message;
  status.style.color = error ? '#b91c1c' : '#0f172a';
}

function renderResponse(data) {
  userIdEl.textContent = data.user_id;
  emailIdEl.textContent = data.email_id;
  rollNumberEl.textContent = data.college_roll_number;
  totalTreesEl.textContent = data.summary.total_trees;
  totalCyclesEl.textContent = data.summary.total_cycles;
  largestRootEl.textContent = data.summary.largest_tree_root || '-';

  hierarchiesEl.innerHTML = '';
  for (const entry of data.hierarchies) {
    const container = document.createElement('div');
    container.className = 'tree-root';
    const title = document.createElement('h3');
    title.textContent = `Root: ${entry.root}`;
    container.appendChild(title);

    const treeNode = createTreeView(entry.tree);
    container.appendChild(treeNode);

    if (entry.has_cycle) {
      const warning = document.createElement('p');
      warning.className = 'note';
      warning.textContent = 'Cycle detected in this component.';
      container.appendChild(warning);
    } else {
      const depth = document.createElement('p');
      depth.className = 'note';
      depth.textContent = `Depth: ${entry.depth}`;
      container.appendChild(depth);
    }

    hierarchiesEl.appendChild(container);
  }

  invalidEntriesEl.innerHTML = data.invalid_entries.length
    ? data.invalid_entries.map((item) => `<li>${item}</li>`).join('')
    : '<li>-</li>';
  duplicateEdgesEl.innerHTML = data.duplicate_edges.length
    ? data.duplicate_edges.map((item) => `<li>${item}</li>`).join('')
    : '<li>-</li>';

  resultSection.classList.remove('hidden');
}

async function submit() {
  const rawText = entriesInput.value.trim();
  if (!rawText) {
    setStatus('Enter at least one relationship before submitting.', true);
    return;
  }

  setStatus('Calling BFHL API...', false);
  resultSection.classList.add('hidden');

  const payload = {
    data: rawText.split('\n').map((line) => line.trim()).filter(Boolean)
  };

  try {
    const response = await fetch('/bfhl', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      throw new Error(`API error ${response.status}`);
    }

    const data = await response.json();
    renderResponse(data);
    setStatus('Success! Response rendered below.', false);
  } catch (error) {
    setStatus(`Failed to call API: ${error.message}`, true);
  }
}

submitBtn.addEventListener('click', submit);
exampleBtn.addEventListener('click', () => {
  entriesInput.value = [
    'A->B',
    'A->C',
    'B->D',
    'C->E',
    'E->F',
    'X->Y',
    'Y->Z',
    'Z->X',
    'P->Q',
    'Q->R',
    'G->H',
    'G->H',
    'G->I',
    'hello',
    '1->2',
    'A->'
  ].join('\n');
  setStatus('Example loaded. Submit to see results.', false);
});
