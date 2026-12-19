/*!
 * flip 1.1.0 - Copyright 2026 Terrill Dent, http://terrill.ca
 * Released under MIT license, http://terrill.ca/flipjs/license
 */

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


var flip = window.flip;

flip.basic = function( bookElement )
{
    // In case a string ID is passed
    bookElement = typeof bookElement === 'string' ? document.getElementById(bookElement) : bookElement;

    if( !bookElement || bookElement.children.length !== 1 || !bookElement.firstElementChild.firstElementChild ){
        console.error( 'Expected a book element with one child containing at least one page' );
        return;
    }

    var pages = [],
        pageElem,
        bookPagesParent,
        onShowComplete;

    bookPagesParent = bookElement.firstElementChild;

    onShowComplete = function( pageIndex ) {
        if( pages[ pageIndex + 1 ] ) {
            flip.prime( pages[ pageIndex + 1 ] );
        }
    };

    // Remove the single child element and create pages
    bookPagesParent.parentNode.removeChild(bookPagesParent);
    while( bookPagesParent.firstElementChild ) {
        pageElem = bookPagesParent.firstElementChild;
        pageElem.parentNode.removeChild( pageElem );
        pages.push( flip.page.create( pageElem, { onShowComplete : onShowComplete } ));
    }

    // Show the first page
    flip.init( bookElement, pages[ 0 ] );
};



var flip = window.flip;

flip.draggable = (function() 
{
    var draggablePrototype = {
            
        getPagePosition : function( pointer )
        {
            return { x : pointer.pageX , y : pointer.pageY };
        },

        getActiveTouch : function( touches )
        {
            for( var i = 0; i < touches.length; i++ ) {
                if( touches[ i ].identifier === this.activeTouchId ) {
                    return touches[ i ];
                }
            }
        },

        getInputType : function( e )
        {
            return e.type.indexOf( 'touch' ) === 0 ? 'touch' : 'mouse';
        },
            
        handleEvent : function( e )
        {
            var that = this;
            
            switch( e.type ) {
                case 'touchstart': // Fall through
                case 'mousedown':
                    that.handleTouchStart( e );
                    break;
                case 'touchmove': // Fall through
                case 'mousemove':
                    that.handleTouchMove( e );
                    break;
                case 'touchcancel': // Fall through
                case 'touchend': // Fall through
                case 'mouseup':
                    that.handleTouchEnd( e );
                    break;
                case 'mouseout':
                    // This filters mouseout events to only those when you leave the window
                    if( !e.relatedTarget || e.relatedTarget.tagName === 'HTML' ){
                        that.handleTouchEnd( e );
                    }
                    break;
            }
        },
        
        reset : function( canceled )
        {
            var that = this;
            
            document.body.removeEventListener( 'touchmove', that, false );
            document.body.removeEventListener( 'touchend',  that,  false );
            document.body.removeEventListener( 'touchcancel', that, false );

            if( flip.simulateTouch ) {
                document.body.removeEventListener( 'mousemove', that, false );
                document.body.removeEventListener( 'mouseup',   that,  false );
                window.removeEventListener( 'mouseout', that, false );
            }
            
            if( that.curXY && that.listener.reset &&
                ( that.activeInputType !== 'touch' || that.outsideBuffer ) ) {
                that.listener.reset( canceled );
            }

            that.activeTouchId = null;
            that.activeInputType = null;
            that.startXY = null;
            that.curXY = null;
            that.outsideBuffer = false;
        },
            
        handleTouchStart : function( e )
        {
            var that = this,
                touch = e.touches && e.touches[ 0 ];

            // Ignore synthetic mouse events that follow touch interactions.
            if( that.lastTouchTime && that.getInputType( e ) === 'mouse' && Date.now() - that.lastTouchTime < 500 ) {
                return;
            }
            
            if( that.curXY && e.touches && e.touches.length > 1 ) {
                that.reset( true );
                return;
            }

            if( flip.transitioning || flip.autotransition ||
                that.curXY || ( e.touches && e.touches.length !== 1 ) ||
                ( e.button !== undefined && e.button !== 0 ) ||
                e.target.isContentEditable ||
                ( e.target.closest && e.target.closest( 'a[href], button, input, label, select, textarea, summary' ) ) ) {
                // Leave native interactions to controls and ignore non-primary input
                return;
            }

            that.activeInputType = that.getInputType( e );
            if( that.activeInputType === 'mouse' ) {
                e.preventDefault();
            }
            
            that.outsideBuffer = false;
            that.curXY = null;
            
            document.body.addEventListener( 'touchmove', that, { passive: false } );
            document.body.addEventListener( 'touchend', that, { passive: false } );
            document.body.addEventListener( 'touchcancel', that, false );
            
            if( flip.simulateTouch ) {
                document.body.addEventListener( 'mousemove', that, false );
                document.body.addEventListener( 'mouseup', that, false );
                window.addEventListener( 'mouseout', that, false );
            }
            
            that.activeTouchId = touch ? touch.identifier : null;
            that.startXY = that.getPagePosition( touch || e );
            that.curXY = that.startXY;
            if( that.activeInputType === 'mouse' && that.listener.start ) {
                that.listener.start();
            }
        },
        
        // This is bound to the document.body
        handleTouchMove : function( e )
        {
            var that = this,
                touch = that.getInputType( e ) === 'touch',
                pointer,
                deltaY,
                deltaX,
                absX,
                absY;

            if( that.activeInputType && that.getInputType( e ) !== that.activeInputType ) {
                return;
            }
            
            if( touch && e.touches.length > 1 ) {
                if( that.outsideBuffer && e.cancelable ) {
                    e.preventDefault();
                }
                that.reset( true );
                return;
            }

            pointer = touch ? that.getActiveTouch( e.changedTouches ) : e;
            if( !pointer ) {
                return;
            }

            that.curXY = that.getPagePosition( pointer );
            deltaX = that.startXY.x - that.curXY.x;
            deltaY = that.startXY.y - that.curXY.y;
            
            absX = Math.abs( deltaX );
            absY = Math.abs( deltaY );
            if( touch && !that.outsideBuffer ) {
                if( !e.cancelable ) {
                    that.reset();
                    return;
                }
                if( Math.max( absX, absY ) < ( that.buffer || 1 ) ) {
                    return;
                }
                if( absY >= absX ) {
                    that.reset();
                    return;
                }
                if( that.listener.start ) {
                    that.listener.start();
                }
            }

            e.preventDefault();
            if( !that.outsideBuffer && absX >= ( that.buffer || 0 ) ) {
                if( that.buffer && that.listener.breach ) {
                    that.listener.breach( deltaX, deltaY );
                }
                that.outsideBuffer = true;
            }

            if( that.outsideBuffer ) {
                if( that.listener.move ) {
                    that.listener.move();
                }
            }
        },
          
        handleTouchEnd : function( e )
        {
            var that = this;

            if( that.activeInputType && that.getInputType( e ) !== that.activeInputType ) {
                return;
            }

            if( that.getInputType( e ) === 'touch' ) {
                if( !that.getActiveTouch( e.changedTouches ) ) {
                    return;
                }
                that.lastTouchTime = Date.now();
            }

            if( e.cancelable ) {
                e.preventDefault();
            }
            that.reset( e.type === 'touchcancel' );
        }
    };
    
    return {
        
        create : function( target, listener, buffer ) {
            
            var draggable = Object.create( draggablePrototype );
            
            draggable.target = target;
            draggable.listener = listener;
            draggable.buffer = buffer;
            draggable.activeInputType = null;
            draggable.lastTouchTime = 0;

            target.addEventListener( 'touchstart', draggable, false );
            if( flip.simulateTouch ) {
                target.addEventListener( 'mousedown', draggable, false );
            }
            return draggable;
        }
    };
}());



var flip = window.flip;

flip.page = (function() 
{
    var pagePrototype = {
    
        refreshFlip : function()
        {
            var that = this,
                oldFlip = that.flip,
                oldFlipParent;

            if( flip.transitioning ) {
                if( !that.dirty ) {
                    that.dirty = true;
                    flip.addListener( that );
                }
                return;
            }

            if( that.dirty ){
                that.dirty = false;
                flip.removeListener( that );
            }

            that.flip = that.html.cloneNode( true );
                
            if( oldFlip && oldFlip.parentNode ) {
                oldFlipParent = oldFlip.parentNode;
                if( oldFlipParent ) {
                    oldFlipParent.removeChild( oldFlip );
                    oldFlipParent.appendChild( that.flip );
                }
            }
        },

        globalTransitionEnd : function() {
            this.refreshFlip();
        },

        // When a transition is started
        onObscure : function()
        {
            var that = this;
            if( that.listener.onObscure ) {
                that.listener.onObscure();
            }
        },

        // When the page is the topmost
        onStay : function()
        {
            var that = this;
            if( that.listener.onStay ) {
                that.listener.onStay();
            }
        },

        // When the page is originally shown
        onShowComplete : function(index)
        {
            var that = this;
            if( that.listener.onShowComplete ) {
                that.listener.onShowComplete(index);
            }
            that.onStay();
        }
    };
    
    return {

        // Create a custom page using provided HTML
        create : function( pageContentElem, listener ) {
            
            var draggable = Object.create( pagePrototype );
        
            flip.addClass( pageContentElem, 'flip-page' );

            draggable.listener = listener || {};
            draggable.html = flip.createElem( 'div', {className: 'flip-page-wrapper'});
            draggable.html.appendChild( pageContentElem );
            draggable.flip = draggable.html.cloneNode( true );

            return draggable;
        }
    };
}());


