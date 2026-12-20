flip.js
=======

Mobile first, flat style JavaScript Page Flip Library.

This library creates a page folding effect using a flat visual style. No curling effects are used, and shadows are kept to a minimum. 

![](http://www.terrill.ca/flipjs/img/flip-example@0.5x.png)

Browser requirements
--------------------

Page turns use unprefixed CSS transforms, transitions and `transitionend`.
Dragging also requires native `requestAnimationFrame` and `cancelAnimationFrame`.
The minified bundle's wrapper uses an arrow function.
The minimums below cover syntax and animation APIs, and touch input also requires Touch Events support.

| Bundle | Chrome | Firefox | Safari and iOS Safari | Edge | Opera |
| --- | ---: | ---: | ---: | ---: | ---: |
| Readable | 36 | 23 | 9 | 12 | 23 |
| Minified | 45 | 23 | 10 | 12 | 32 |

These are feature minimums from [MDN browser compatibility data](https://github.com/mdn/browser-compat-data)
and [Firefox 23's native frame APIs](https://developer.mozilla.org/en-US/docs/Mozilla/Firefox/Releases/23).
Firefox 16–22 needs a frame API polyfill for dragging. The stylesheet retains
`-webkit-transform-origin` for [older Android WebViews](https://github.com/mdn/browser-compat-data/blob/main/css/properties/transform-origin.json)
so both halves pivot at the spine.

Examples
--------

- [Apollo photo book](./examples/basic-book/) uses `flip.basic()` and static HTML.
- [Programmatic book](./examples/programmatic/) uses `flip.init()`, `flip.page.create()`, `push()`, `pop()`, and `close()`.
- [Edge case playground](./examples/edge-cases/) includes five seeded pages, form controls, and dynamically added pages.


Basic Example
-----------

First import the CSS and JS files from the '/dist' directory into your project.

The easiest way to get started is by calling `flip.basic(element)`. It expects the provided element to have a single child containing all the pages in the book, as in the example below. 


```
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta http-equiv="X-UA-Compatible" content="IE=edge">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <link rel='stylesheet' type='text/css' media='all' href='flip-v1.1.0.css'>
</head>
<body>

<div id="book" class="flip-book">
    <div>
        <div><h1>Title Page</h1></div>
        <div><h2>Page Two Content</h2></div>
        <div>Page Three Content</div>
        <div>Page Four Content</div>
        <div>Page Five Content</div>
    </div>
</div>

<script type='text/javascript' src='flip-v1.1.0.js'></script>
<script type='text/javascript'>
    window.addEventListener( 'DOMContentLoaded', function(){
        flip.basic( 'book' );
    }, true );
</script>
</body>
</html>
```


DOM Tree Overview
-----------------

The flip engine expects a specific DOM shape. After calling `flip.basic(...)`, pages are moved into internal containers and mirrored for animation.

```text
# Before flip.basic(bookElement)
.flip-book#book
└── <div> (source pages container)
    ├── <div>Page 1 content</div>
    ├── <div>Page 2 content</div>
    └── <div>Page N content</div>

# After flip.basic(...) / flip.init(...)
.flip-book#book
├── .flip-base-pages
│   └── .flip-page-wrapper
│       └── .flip-page
│           └── (your page content)
├── .flip-shadow
└── .flip-pages
    └── .flip-page-wrapper (cloned page used while flipping)
        └── .flip-page
            └── (clone of your page content)
```

Notes:
- `.flip-base-pages` holds the currently visible/static pages.
- `.flip-pages` holds temporary cloned pages used during transition animation.
- `.flip-shadow` is shown during transitions for depth effect.


Advanced Usage
--------------

The [programmatic book](./examples/programmatic/index.html) shows how to create pages at runtime and update navigation from page callbacks.


API
===


### flip.basic(bookElement) 
Creates a flip book using the contents of the provided element. Expects provided element to have a single child element that contains all the pages. This is wrapper, and the easiest way to build a book. No need to look at the rest of the API if this works for you.
 
---------------------------------------

### flip.init(bookElement, firstPage) 
Initializes a book in the provided element. Create `firstPage` with `flip.page.create()`. For an embedded book, give the element a height and set `position: relative` so the rendering layers stay inside it.
 
---------------------------------------

### flip.prime(nextPage) 
Stages a page created with `flip.page.create()` for the next forward turn. Call it while the book is idle or from `onShowComplete` before starting another turn.
 
---------------------------------------

### flip.getStackHeight() 
Returns the number of pages behind the current page. The cover has a stack height of zero.

---------------------------------------

### flip.push(page) 
Push a new page onto the book and transition it into view. During a turn, including while a drag is settling, calls to `push()`, `pop()`, `close()`, and `prime()` and attempts to start another gesture are ignored. A programmatic turn starts blocking other turns as soon as it is requested.

---------------------------------------

### flip.pop() 
Go back one page and pop the current page off the stack.

---------------------------------------

### flip.close() 
Close the book and return to the first page, removing all other pages from stack.

---------------------------------------

### flip.page.create(pageContentElement, listener) 
Creates a page for the book with the provided content element. The optional page event listener parameter expects an object with functions named the following (all optional): 

    ```
    {
        onObscure:      function(){},
        onStay:         function(){},
        onShowComplete: function(index){}
    }
    ``` 
 
---------------------------------------


Limitations
-----------

Making changes to page content during a transition is not handled very well. The library creates a shadow copy of the original HTML for use while flipping. Modifying the page during transit can result in a partial rendering. It's best to modify pages after flipping is complete. You can register a callback for the end of various animation events with the API.


Build Instructions
------------------

The project now uses [Bun](https://bun.sh) for builds and local development.

Build the browser bundles and stylesheet in `dist/`:

```
bun run build
```

For active development, run the local static server and open the examples in your browser:

```
bun run dev
```

Open the examples index at [http://localhost:3000](http://localhost:3000). Use `PORT` to choose another port.

To open a specific example by default, set `DEV_ROOT` when starting the server:

```
DEV_ROOT=/examples/edge-cases/ bun run dev
```

You can also rebuild automatically while editing source files:

```
bun run build:watch
```

Looking for a JavaScript Wizard?
------------------

This library was made by Terrill Dent. [I am available for hire, or consulting](http://www.terrill.ca/about/). Get in touch and let's work together!

