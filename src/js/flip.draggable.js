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
            
            that.activeInputType = null;
            that.activeTouchId = null;

            if( !that.curXY  ) {
                return;
            }
            
            if( that.listener.reset ) {
                that.listener.reset( canceled );
            }

            that.curXY = null;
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

            e.preventDefault();
            that.activeInputType = that.getInputType( e );
            
            that.outsideBuffer = false;
            that.curXY = null;
            
            document.body.addEventListener( 'touchmove', that, { passive: false } );
            document.body.addEventListener( 'touchend', that, false );
            document.body.addEventListener( 'touchcancel', that, false );
            
            if( flip.simulateTouch ) {
                document.body.addEventListener( 'mousemove', that, false );
                document.body.addEventListener( 'mouseup', that, false );
                window.addEventListener( 'mouseout', that, false );
            }
            
            that.activeTouchId = touch ? touch.identifier : null;
            that.startXY = that.getPagePosition( touch || e );
            that.curXY = that.startXY;
            if( that.listener.start ) {
                that.listener.start();
            }
        },
        
        // This is bound to the document.body
        handleTouchMove : function( e )
        {
            var that = this,
                pointer,
                deltaY,
                deltaX;

            if( that.activeInputType && that.getInputType( e ) !== that.activeInputType ) {
                return;
            }
            
            if( e.touches && e.touches.length > 1 ) {
                e.preventDefault();
                that.reset( true );
                return;
            }

            pointer = e.changedTouches ? that.getActiveTouch( e.changedTouches ) : e;
            if( !pointer ) {
                return;
            }

            e.preventDefault();
                        
            // Check if we are outside the horizontal scroll buffer
            that.curXY = that.getPagePosition( pointer );
            deltaX = that.startXY.x - that.curXY.x;
            deltaY = that.startXY.y - that.curXY.y;
            
            if( that.buffer ) {
                if( !that.outsideBuffer && Math.abs( deltaX ) >= that.buffer ) {
                        
                    if( that.listener.breach ) {
                        that.listener.breach( deltaX, deltaY );
                    }

                    that.outsideBuffer = true;
                }
            }
            
            if( !that.buffer || that.outsideBuffer ) {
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

            e.preventDefault();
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

