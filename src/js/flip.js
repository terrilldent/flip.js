
var flip = window.flip = (function()
{
    var flip = {},

        listeners = [],

        // Functions
        getAngle,
        updatePosition,
        beginAutoTransition,
        commonEndTransition,
        onTransitionEndStay,
        onTransitionEndNext,
        onTransitionEndPrev,

        // HTML
        pagesContainer,
        flipPagesContainer,
        frontPage,

        // Variables
        transitionForward,
        previousAngle,
        dragFrame,
        transitionId = 0,
        dragWidth,
        dragStartX,

        // Objects
        draggableControl,
        dragListener,
        pageStack = [],

        prevPage,
        topPage,
        nextPage,

        leftBase,
        rightBase,

        leftFlip,
        rightFlip;

    flip.simulateTouch = !( 'ontouchstart' in window || navigator.maxTouchPoints > 0 || navigator.msMaxTouchPoints > 0 );

    getAngle = function()
    {
        var deltaX = draggableControl.startXY.x - draggableControl.curXY.x,
            angle;

        if( !deltaX ) {
            return transitionForward ? 0 : 180;
        }

        var distance = transitionForward ? deltaX : -deltaX,
            toEdge = transitionForward ? dragStartX : dragWidth - dragStartX,
            target = transitionForward ? nextPage : prevPage;

        angle = Math.max( 0, 180 * distance / Math.min( dragWidth / 2, toEdge * 0.9 ) );
        angle = target ? Math.min( 180, angle ) : Math.min( 60, Math.pow( angle, 0.8 ) );

        return transitionForward ? angle : 180 - angle;
    };

    beginAutoTransition = function()
    {
        // Reserve the turn now. Page copies can still refresh before breach().
        flip.autotransition = true;

        // Discard any pointer input that has not crossed the drag threshold.
        if( draggableControl && draggableControl.curXY ) {
            draggableControl.reset();
        }
    };

    commonEndTransition = function()
    {
        flip.transitioning = false;
        flip.autotransition = false;
        flipPagesContainer.style.display = 'none';

        setTimeout( function() {
            flip.fire( 'globalTransitionEnd' );
        }, 0 );
    };

    onTransitionEndStay = function()
    {
        var page = topPage,
            endedTransition = transitionId;

        commonEndTransition();

        if( leftFlip ) {
            leftFlip.removeEventListener( 'transitionend', onTransitionEndStay, false);
        }
        if( rightFlip ) {
            rightFlip.removeEventListener( 'transitionend', onTransitionEndStay, false);
        }

        if( transitionForward ) {
            if( nextPage ) {
                nextPage.html.style.display = 'none';
            }
            flip.removeClass( topPage.html, 'left' );
        } else {
            if( prevPage ) {
                prevPage.html.style.display = 'none';
            }
            flip.removeClass( topPage.html, 'right' );
        }

        setTimeout( function() {
            if( page === topPage && endedTransition === transitionId &&
                !flip.transitioning && !flip.autotransition ) {
                page.onStay();
            }
        }, 0 );
    };

    onTransitionEndNext = function()
    {
        if( nextPage ) {
            flip.removeClass( nextPage.html, 'right' );
        }

        commonEndTransition();
        topPage.html.style.display = 'none';

        // Add new top page to stack
        pageStack.push( topPage );

        if( leftFlip ) {
            leftFlip.removeEventListener( 'transitionend', onTransitionEndNext, false);
        }

        if( prevPage ) {
            // We are moving forward and we no longer need to keep prevPage's
            // HTML on the screen. Remove it for memory and performance
            flip.remove( prevPage.html );
            flip.remove( prevPage.flip );
        }

        prevPage = topPage;
        topPage = nextPage;
        nextPage = null;

        if( topPage.html.style.display !== 'block' ){
            topPage.html.style.display = 'block';
        }

        topPage.onShowComplete( pageStack.length );
    };

    onTransitionEndPrev = function()
    {
        if( prevPage ) {
            flip.removeClass( prevPage.html, 'left' );
        }

        commonEndTransition();
        topPage.html.style.display = 'none';

        // Remove the top page from stack
        pageStack.pop();

        if( rightFlip ) {
            rightFlip.removeEventListener( 'transitionend', onTransitionEndPrev, false);
        }

        if( nextPage ) {
            // We no longer need the element in the Next position
            // Remove for memory and performance
            flip.remove( nextPage.html );
            flip.remove( nextPage.flip );
        }

        nextPage = topPage;
        topPage = prevPage;
        prevPage = null;
        if( pageStack.length > 0 ) {

            prevPage = pageStack[ pageStack.length - 1 ] || null;

            prevPage.html.style.display = 'none';
            pagesContainer.appendChild( prevPage.html );

            prevPage.flip.style.display = 'none';
            flipPagesContainer.appendChild( prevPage.flip );
        }

        topPage.onShowComplete( pageStack.length );
    };

    function rotate( panel, degrees )
    {
        panel.style.transform = 'translateX( 0 ) perspective(3000px) rotateY(' + degrees + 'deg)';
    }

    function showPanel( panel, side )
    {
        if( panel ) {
            flip.addClass( panel, side );
            flip.removeClass( panel, side === 'right' ? 'left' : 'right' );
            panel.style.display = 'block';
        }
    }

    dragListener = {

        start : function()
        {
            var bounds = pagesContainer.getBoundingClientRect();

            dragWidth = bounds.width;
            // The input controller reports document coordinates.
            dragStartX = draggableControl.startXY.x - ( bounds.left + window.scrollX );
        },

        breach : function( deltaX )
        {
            transitionId++;
            flip.transitioning = true;
            previousAngle = null;

            if( deltaX > 0 ) {

                // Going forward (to next)
                transitionForward = true;

                leftBase   = topPage.html;
                rightFlip  = topPage.flip;

                rightBase  = ( nextPage ? nextPage.html : null );
                leftFlip   = ( nextPage ? nextPage.flip : null );

            } else {

                // Going backward (to prev)
                transitionForward = false;

                rightBase  = topPage.html;
                leftFlip   = topPage.flip;

                leftBase   = ( prevPage ? prevPage.html : null );
                rightFlip  = ( prevPage ? prevPage.flip : null );
            }

            // TODO: refresh flip?

            if( !flip.autotransition ){
                flip.addClass( flipPagesContainer, 'dragging' );

                if( leftFlip ) {
                    leftFlip.style.transition  = 'transform 0s';
                    leftFlip.removeEventListener( 'transitionend', onTransitionEndStay, false);
                    leftFlip.removeEventListener( 'transitionend', onTransitionEndNext, false);
                }
                if( rightFlip ) {
                    rightFlip.style.transition  = 'transform 0s';
                    rightFlip.removeEventListener( 'transitionend', onTransitionEndStay, false);
                    rightFlip.removeEventListener( 'transitionend', onTransitionEndPrev, false);
                }
            }


            topPage.onObscure();

            // Hide any panels from next/previous transitions
            // that might already be underway
            if( transitionForward && prevPage ) {
                prevPage.html.style.display = 'none';
            } else if( nextPage ) {
                nextPage.html.style.display = 'none';
            }

            showPanel( rightBase, 'right' );
            showPanel( leftBase, 'left' );
            showPanel( rightFlip, 'right' );
            showPanel( leftFlip, 'left' );

            flipPagesContainer.style.display = 'block';
        },

        reset : function( canceled )
        {
            if( flip.autotransition ) {
                return;
            }

            if( canceled ) {
                if( draggableControl.outsideBuffer ) {
                    if( flip.waiting ) {
                        window.cancelAnimationFrame( dragFrame );
                        flip.waiting = false;
                    }
                    flip.removeClass( flipPagesContainer, 'dragging' );
                    onTransitionEndStay();
                }
                return;
            }

            if( !leftFlip && !rightFlip ) {
                return;
            }

            var angle = getAngle(),
                dropLeftHandler,
                dropRightHandler;

            if( flip.waiting ) {
                window.cancelAnimationFrame( dragFrame );
                updatePosition();
                // Commit the drag transform before setting the release transition.
                var turningPage = angle < 90 ? rightFlip : leftFlip;
                if( turningPage ) {
                    void window.getComputedStyle( turningPage ).transform;
                }
            }

            previousAngle = null;

            flip.removeClass( flipPagesContainer, 'dragging' );

            if( transitionForward ) {
                dropLeftHandler = onTransitionEndNext;
                dropRightHandler = onTransitionEndStay;
            } else {
                dropLeftHandler = onTransitionEndStay;
                dropRightHandler = onTransitionEndPrev;
            }

            if( angle === 0 ) {
                dropRightHandler();
            } else if( angle >= 180 ) {
                dropLeftHandler();
            } else if( angle < 90 && rightFlip ) {
                rotate( rightFlip, 0 );
                rightFlip.style.transition = 'transform ' + ( 500 * angle / 90 ) + 'ms ease-in';
                rightFlip.addEventListener( 'transitionend', dropRightHandler, false);
            } else if( leftFlip ) {
                rotate( leftFlip, -360 );
                leftFlip.style.transition  = 'transform ' + ( 500 * ( 180 - angle ) / 90 ) + 'ms ease-in';
                leftFlip.addEventListener( 'transitionend', dropLeftHandler, false);
            }
        },

        move : function()
        {
            if (!flip.waiting) {
                dragFrame = window.requestAnimationFrame( updatePosition );
                flip.waiting = true;
            }
        }
    };

    updatePosition = function()
    {
        flip.waiting = false;

        if( !leftFlip && !rightFlip ) {
            return;
        }

        var angle = getAngle();

        if( angle < 90 ) {
            if( ( !previousAngle || previousAngle >= 90 ) && leftFlip ) {
                leftFlip.style.transform = 'translateX( 4000px )';
            }
            rotate( rightFlip, -angle );
        } else if( angle >= 90 ) {
            if( ( !previousAngle || previousAngle < 90 ) && rightFlip ) {
                rightFlip.style.transform = 'translateX( 4000px )';
            }
            rotate( leftFlip, -( 180 + angle ) );
        }

        previousAngle = angle;
    };


    // -------- PUBLIC HTML FUNCTIONS -------- //

    flip.remove = function( element )
    {
        if( element.parentNode ) {
            element.parentNode.removeChild( element );
        }
    };

    flip.forEach = function( arrayCollection, callback )
    {
        var num = arrayCollection.length,
            i;

        for( i = 0; i < num; i++ ) {
            callback( arrayCollection[ i ] );
        }
    };

    flip.hasClass = function( element, className )
    {
        return element.className.match(new RegExp('(\\s|^)' + className + '(\\s|$)'));
    };

    flip.addClass = function( element, className )
    {
        if( !flip.hasClass( element, className ) ){
             element.className += " " + className;
        }
    };

    flip.removeClass = function( element, className )
    {
        if( flip.hasClass( element, className ) ){
            var reg = new RegExp('(\\s|^)' + className + '(\\s|$)');
            element.className = element.className.replace( reg, ' ' );
        }
    };


    // -------- PUBLIC LISTENER FUNCTIONS -------- //

    flip.addListener = function( listener ) {
        listeners.push( listener );
    };

    flip.removeListener = function( listener ) {
        var index = listeners.indexOf( listener );
        if( index >= 0 ) {
            listeners.splice( index, 1 );
        }
    };

    flip.fire = function( eventName, message ) {
        flip.forEach( listeners.slice(), function( listener ) {
            if( listener && listener[ eventName ] ) {
                listener[ eventName ]( message );
            }
        });
    };

    // -------- PUBLIC FLIP FUNCTIONS -------- //

    flip.close = function()
    {
        if( !flip.transitioning && !flip.autotransition && topPage !== frontPage ) {

            beginAutoTransition();

            if( pageStack.length > 1 ) {

                if( prevPage ) {
                    flip.remove( prevPage.flip );
                    flip.remove( prevPage.html );
                }

                // Remove pages between top and front
                pageStack.splice( 0, pageStack.length - 1 );

                prevPage = frontPage;
                prevPage.html.style.display = '';
                pagesContainer.insertBefore( prevPage.html, topPage.html );
                flipPagesContainer.insertBefore( prevPage.flip, topPage.flip );

                topPage.refreshFlip();
            }

            animateTurn( false );
        }
    };

    function animateTurn( forward )
    {
        // Let page order changes complete before starting the turn.
        setTimeout( function() {
            dragListener.breach( forward ? 20 : -20, 0 );

            var first = forward ? rightFlip : leftFlip,
                second = forward ? leftFlip : rightFlip;

            rotate( first, forward ? 0 : -360 );
            rotate( second, forward ? 90 : -90 );
            first.style.transition = second.style.transition = 'transform 300ms ease-in';

            // Commit the starting transform before asking the browser to animate it.
            void window.getComputedStyle( first ).transform;

            function secondHalfFlip() {
                first.removeEventListener( 'transitionend', secondHalfFlip, false);
                rotate( second, 0 );
                setTimeout( forward ? onTransitionEndNext : onTransitionEndPrev, 400 );
            }

            first.addEventListener( 'transitionend', secondHalfFlip, false);
            rotate( first, forward ? -90 : -270 );
        }, 0 );
    }

    flip.pop = function()
    {
        if( !flip.transitioning && !flip.autotransition && topPage !== frontPage ) {
            beginAutoTransition();
            animateTurn( false );
        }
    };

    flip.push = function( newPageControl )
    {
        if( flip.transitioning || flip.autotransition ) {
            return;
        }

        if( !frontPage ) {

            // This is the base case
            // That happens on startup
            // No animation for now

            topPage = newPageControl;
            frontPage = topPage;
            pagesContainer.appendChild( topPage.html );
            flipPagesContainer.appendChild( topPage.flip );

            topPage.onShowComplete( pageStack.length );

        } else {

            // This invokes an artificial page flip

            beginAutoTransition();
            stageNextPage( newPageControl );

            animateTurn( true );
        }
    };

    flip.getStackHeight = function()
    {
        return pageStack.length;
    };

    function stageNextPage( nextPageControl )
    {
        if( nextPage && nextPage !== nextPageControl ) {
            flip.remove( nextPage.html );
            flip.remove( nextPage.flip );
        }

        nextPage = nextPageControl;

        nextPage.html.style.display = 'none';
        pagesContainer.appendChild( nextPage.html );

        nextPage.flip.style.display = 'none';
        flipPagesContainer.appendChild( nextPage.flip );
    }

    flip.prime = function( nextPageControl )
    {
        if( !flip.transitioning && !flip.autotransition ) {
            stageNextPage( nextPageControl );
        }
    };

    flip.createElem = function( tagName, attributes ){
        var element = document.createElement( tagName ),
            key;

        for( key in attributes ) {
            if( attributes.hasOwnProperty( key ) ) {
                element[ key ] = attributes[ key ];
            }
        }
        return element;
    };

    flip.init = function( bookElement, firstPage )
    {
        var fragment = document.createDocumentFragment();

        pagesContainer     = flip.createElem('div', { className: 'flip-base-pages' });
        flipPagesContainer = flip.createElem('div', { className: 'flip-pages' });

        fragment.appendChild( pagesContainer );
        fragment.appendChild( flipPagesContainer );
        bookElement.appendChild( fragment );

        if( firstPage ) {
            flip.push( firstPage );
        }

        draggableControl = flip.draggable.create( pagesContainer, dragListener, 10 );
    };

    return flip;
}());
