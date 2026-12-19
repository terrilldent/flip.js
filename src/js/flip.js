
var flip = window.flip = (function()
{
    var flip = {},

        listeners = [],

        transitionKey = 'transition',
        transformKey = 'transform',
        transformProp = 'transform',
        transitionEndEventName = 'transitionend',
        perspectiveUnits = 'px',

        nextFrame = (function() {
            return window.requestAnimationFrame
                || window.webkitRequestAnimationFrame
                || window.mozRequestAnimationFrame
                || window.oRequestAnimationFrame
                || window.msRequestAnimationFrame
                || function(callback) { return setTimeout(callback, 1); };
        })(),
        cancelFrame = (function () {
            return window.cancelAnimationFrame
                || window.cancelRequestAnimationFrame
                || window.webkitCancelAnimationFrame
                || window.webkitCancelRequestAnimationFrame
                || window.mozCancelRequestAnimationFrame
                || window.oCancelRequestAnimationFrame
                || window.msCancelRequestAnimationFrame
                || clearTimeout;
        })(),

        // Functions
        getAngle,
        updatePosition,
        //getShadowOpacity,
        beginAutoTransition,
        commonEndTransition,
        onTransitionEndStay,
        onTransitionEndNext,
        onTransitionEndPrev,

        // HTML
        pagesContainer,
        flipPagesContainer,
        frontPage,
        shadow,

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

        if( transitionForward ) {

            // Going to Next
            angle = 180 * deltaX / Math.min( dragWidth / 2, dragStartX * 0.9 );

            if( !nextPage ) {
                // Dampen only movement toward the edge.
                angle = Math.min( 60, Math.pow( Math.max( 0, angle ), 0.8 ) );
            } else {
                // Linear
                angle = Math.max( 0, Math.min( 180, angle ) );
            }

        } else {
            // Going to Previous
            angle = 180 * deltaX / Math.min( dragWidth / 2, ( dragWidth - dragStartX ) * 0.9 );

            if( !prevPage ) {
                // Dampen only movement toward the edge.
                angle = Math.max( 120, 180 - Math.pow( Math.max( 0, -angle ), 0.8 ) );
            } else {
                // Linear
                angle = 180 - Math.abs( Math.min( 0, Math.max( -180, angle ) ) );
            }
        }

        return angle;
    };

    /*
    getShadowOpacity = function( angle )
    {
        if( angle > 90 ) {
            angle = 180 - angle;
        }
        return Math.abs( 0.00001 * ( Math.pow( angle, 2 ) ) - 0.07 );
    };
    */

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
        shadow.style.display = 'none';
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
            leftFlip.removeEventListener( transitionEndEventName, onTransitionEndStay, false);
        }
        if( rightFlip ) {
            rightFlip.removeEventListener( transitionEndEventName, onTransitionEndStay, false);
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
            leftFlip.removeEventListener( transitionEndEventName, onTransitionEndNext, false);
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
            rightFlip.removeEventListener( transitionEndEventName, onTransitionEndPrev, false);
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
                    leftFlip.style[transitionKey]  = transformProp + ' 0s';
                    leftFlip.removeEventListener( transitionEndEventName, onTransitionEndStay, false);
                    leftFlip.removeEventListener( transitionEndEventName, onTransitionEndNext, false);
                }
                if( rightFlip ) {
                    rightFlip.style[transitionKey]  = transformProp + ' 0s';
                    rightFlip.removeEventListener( transitionEndEventName, onTransitionEndStay, false);
                    rightFlip.removeEventListener( transitionEndEventName, onTransitionEndPrev, false);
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

            // Base Panels
            if( rightBase ) {
                flip.addClass( rightBase, 'right' );
                flip.removeClass( rightBase, 'left' );
                rightBase.style.display = 'block';
            }

            if( leftBase ) {
                flip.addClass( leftBase, 'left' );
                flip.removeClass( leftBase, 'right' );
                leftBase.style.display = 'block';
            }

            // Flip Panels
            if( rightFlip ) {
                flip.addClass( rightFlip, 'right' );
                flip.removeClass( rightFlip, 'left' );
                rightFlip.style.display = 'block';
            }

            if( leftFlip ) {
                flip.addClass( leftFlip, 'left' );
                flip.removeClass( leftFlip, 'right' );
                leftFlip.style.display = 'block';
            }

            shadow.style.display = 'block';

            shadow.style.opacity = 0;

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
                        cancelFrame( dragFrame );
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
                cancelFrame( dragFrame );
                updatePosition();
                // Commit the drag transform before setting the release transition.
                var turningPage = angle < 90 ? rightFlip : leftFlip;
                if( turningPage ) {
                    void window.getComputedStyle( turningPage )[transformKey];
                }
            }

            previousAngle = null;

            flip.removeClass( flipPagesContainer, 'dragging' );

            // TODO: Set Shadow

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
                rightFlip.style[transformKey]  = 'translateX( 0 ) perspective( ' + 3000 + perspectiveUnits + ') rotateY( -0deg )';
                rightFlip.style[transitionKey] = transformProp + ' ' + ( 500 * angle / 90 ) + 'ms ease-in';
                rightFlip.addEventListener( transitionEndEventName, dropRightHandler, false);
            } else if( leftFlip ) {
                leftFlip.style[transformKey]   = 'translateX( 0 ) perspective( ' + 3000 + perspectiveUnits + ') rotateY( -360deg )';
                leftFlip.style[transitionKey]  = transformProp + ' ' + ( 500 * ( 180 - angle ) / 90 ) + 'ms ease-in';
                leftFlip.addEventListener( transitionEndEventName, dropLeftHandler, false);
            }
        },

        move : function()
        {
            if (!flip.waiting) {
                dragFrame = nextFrame(updatePosition);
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

        //shadow.style.backgroundColor = "rgba( 0, 0, 0, " +  getShadowOpacity( angle ) + " )";
        //shadow.style.opacity = getShadowOpacity( angle );

        if( angle < 90 ) {
            if( ( !previousAngle || previousAngle >= 90 ) && leftFlip ) {
                leftFlip.style[transformKey] = 'translateX( 4000px )';
            }
            rightFlip.style[transformKey] = 'translateX( 0 ) perspective( ' + 3000 + perspectiveUnits + ') rotateY( -' + angle + 'deg )';
        } else if( angle >= 90 ) {
            if( ( !previousAngle || previousAngle < 90 ) && rightFlip ) {
                rightFlip.style[transformKey] = 'translateX( 4000px )';
            }
            leftFlip.style[transformKey]  = 'translateX( 0 ) perspective( ' + 3000 + perspectiveUnits + ') rotateY( -' + ( 180 + angle ) + 'deg )';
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
            listeners.splice( listeners.indexOf( listener ), 1 );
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

            animatePop();
        }
    };

    function animatePop()
    {
        var secondHalfFlip;

        // Let page order changes complete before starting the backward turn.
        setTimeout( function() {
            var baseTransform = 'translateX(0px) perspective(3000' + perspectiveUnits + ') ';

            // Start the artificial transition
            dragListener.breach( -20, 0 );

            rightFlip.style[transformKey] = baseTransform + 'rotateY( -90deg )';
            leftFlip.style[transformKey]  = baseTransform + 'rotateY( -360deg )';

            rightFlip.style[transitionKey] = transformProp + ' 300ms ease-in';
            leftFlip.style[transitionKey]  = transformProp + ' 300ms ease-in';

            // Commit the starting transform before asking the browser to animate it.
            window.getComputedStyle( leftFlip ).transform;

            secondHalfFlip = function() {
                leftFlip.removeEventListener( transitionEndEventName, secondHalfFlip, false);
                rightFlip.style[transformKey] = baseTransform + 'rotateY( 0deg )';

                setTimeout( onTransitionEndPrev, 400 );
            };

            leftFlip.addEventListener( transitionEndEventName, secondHalfFlip, false);
            leftFlip.style[transformKey] = baseTransform + 'rotateY( -270deg )';
        }, 0 );
    }

    flip.pop = function()
    {
        if( !flip.transitioning && !flip.autotransition && topPage !== frontPage ) {
            beginAutoTransition();
            animatePop();
        }
    };

    flip.push = function( newPageControl )
    {
        var secondHalfFlip;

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

            setTimeout( function() {
                var baseTransform = 'translateX( 0 ) perspective(3000' + perspectiveUnits + ') ';

                // Start the artificial transition
                dragListener.breach( 20, 0 );

                rightFlip.style[transformKey] = baseTransform + 'rotateY( 0deg )';
                leftFlip.style[transformKey]  = baseTransform + 'rotateY( 90deg )';

                rightFlip.style[transitionKey]  = transformProp + ' 300ms ease-in';
                leftFlip.style[transitionKey]   = transformProp + ' 300ms ease-in';

                // Commit the starting transform before asking the browser to animate it.
                window.getComputedStyle( rightFlip ).transform;

                secondHalfFlip = function() {
                    rightFlip.removeEventListener( transitionEndEventName, secondHalfFlip, false);
                    leftFlip.style[transformKey] = baseTransform + 'rotateY( 0deg )';

                    setTimeout( onTransitionEndNext, 400 );
                };

                rightFlip.addEventListener( transitionEndEventName, secondHalfFlip, false);
                rightFlip.style[transformKey] = baseTransform + 'rotateY( -90deg )';
            }, 0 );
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
        shadow             = flip.createElem('div', { className: 'flip-shadow' });

        fragment.appendChild( pagesContainer );
        fragment.appendChild( shadow );
        fragment.appendChild( flipPagesContainer );
        bookElement.appendChild( fragment );

        if( firstPage ) {
            flip.push( firstPage );
        }

        draggableControl = flip.draggable.create( pagesContainer, dragListener, 10 );
    };

    return flip;
}());
