import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../client/client.js', import.meta.url), 'utf8');

test('the client half registers the sidebar entry, page, and icon', () => {
  let definition;
  vm.runInNewContext(source, {
    window: {
      __ModuleLoader__: {
        load(value) {
          definition = value;
        },
      },
    },
  });

  assert.equal(definition.id, 'dsh-ai-daily-digest');

  const plugin = definition.factory((request) => {
    assert.equal(request, 'react');
    return {
      createElement(type, props, ...children) {
        return { type, props, children };
      },
    };
  });

  assert.deepEqual(Array.from(plugin.inject), ['slots', 'locale']);
  assert.equal(plugin.name, 'dsh-ai-daily-digest');

  const registrations = {};
  let locale;
  const ctx = {
    effect(fn) {
      return fn();
    },
    locale: {
      register(namespace, dictionary) {
        locale = { namespace, dictionary };
        return () => {};
      },
      bind() {
        return (key) => locale.dictionary.zh[key] ?? key;
      },
    },
    slots: {
      inject(_name, fn) {
        return fn();
      },
      register(options, component) {
        registrations[options.name] = { options, component };
        return () => {};
      },
    },
  };

  plugin.apply(ctx);

  assert.equal(locale.namespace, 'ai-digest');
  assert.deepEqual(Object.keys(locale.dictionary).sort(), ['en', 'zh']);

  const sidebar = registrations['sidebar.panellist'];
  const main = registrations.main;
  assert.ok(sidebar);
  assert.ok(main);
  assert.equal(sidebar.options.id, 'ai-digest');
  assert.equal(main.options.key, sidebar.options.id);
  assert.equal(sidebar.options.label(), 'AI 日报');

  const icon = sidebar.component({ size: 18 });
  assert.equal(icon.type, 'svg');
  assert.equal(icon.props.width, 18);
  assert.equal(icon.props.height, 18);
  assert.equal(icon.props['aria-hidden'], 'true');
  assert.equal(typeof main.component, 'function');
});
