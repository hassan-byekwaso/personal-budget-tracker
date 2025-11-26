import { useEffect, useRef } from 'react';
import { io } from 'socket.io-client';

/**
 * Custom hook to manage a Socket.IO connection.
 * @param {string} serverUrl - The URL of the Socket.IO server.
 * @param {Object.<string, function>} eventHandlers - An object where keys are event names and values are handler functions.
 * @returns {React.MutableRefObject<Socket>} A ref to the socket instance.
 */
export function useSocket(serverUrl, eventHandlers) {
  const socketRef = useRef(null);

  useEffect(() => {
    // Establish connection
    const socket = io(serverUrl);
    socketRef.current = socket;

    console.log(`Socket connecting to ${serverUrl}...`);
    socket.on('connect', () => {
      console.log('Socket connected with ID:', socket.id);
    });

    // Register all event handlers
    for (const event in eventHandlers) {
      socket.on(event, eventHandlers[event]);
    }

    // Cleanup on unmount
    return () => {
      console.log('Socket disconnecting...');
      socket.disconnect();
    };
  }, [serverUrl, eventHandlers]); // Re-connect if serverUrl or handlers change

  return socketRef;
}