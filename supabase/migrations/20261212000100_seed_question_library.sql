
INSERT INTO public.question_library
(topic, question, options, multi, sort_order)
VALUES
('type', 'What do you want to build?',
 '["Website", "Mobile app", "Online shop", "Booking system", "Other", "I''m not sure yet"]',
 false, 1),

('goal', 'What should visitors be able to do?',
 '["See information", "Contact you", "Book a time", "Buy something", "Log in", "Other", "I''m not sure yet"]',
 true, 2),

('pages', 'Which pages do you need?',
 '["Home", "About", "Services or menu", "Gallery", "Contact", "Other", "I''m not sure yet"]',
 true, 3),

('content', 'Who will provide the text, photos and logo?',
 '["I will", "Please create them", "Some of each", "Other", "I''m not sure yet"]',
 false, 4),

('deadline', 'When do you need it ready?',
 '["Within 2 weeks", "Within a month", "A specific date (type it)", "No fixed date", "Other", "I''m not sure yet"]',
 false, 5),

('style', 'Which look do you like?',
 '["Simple and plain", "Bold and colourful", "Like a website I will share", "Other", "I''m not sure yet"]',
 false, 6),

('budget', 'Do you have a budget in mind?',
 '["Yes (type it)", "Please suggest one", "Other", "I''m not sure yet"]',
 false, 7),

('done', 'How will you know it is finished?',
 '["All pages are live", "I can update it myself", "Customers can order or book", "Other", "I''m not sure yet"]',
 true, 8);
